import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CITY_CHOICES,
  TOPICS,
} from '../../supabase/functions/whatsapp-webhook/catalog.ts';
import {
  type Inbound,
  type Outcome,
  type Profile,
  type Reply,
  respond,
} from '../../supabase/functions/whatsapp-webhook/conversation.ts';
import {
  commandOf,
  NOTICE_VERSION,
} from '../../supabase/functions/whatsapp-webhook/copy.ts';
import { replyProblems } from '../../supabase/functions/whatsapp-webhook/format.ts';
import { QUICK_PICK_CITIES } from '../config/discovery/cities.ts';
import { TOPIC_IDS } from '../config/discovery/topics.ts';
import en from '../i18n/messages/en.json' with { type: 'json' };
import fr from '../i18n/messages/fr.json' with { type: 'json' };

const NOW = new Date('2027-01-05T10:00:00Z');
const CONTACT = { whatsapp: '+237 690 00 00 00', email: 'hello@example.com' };
const NO_CONTACT = { whatsapp: null, email: null };

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    language: 'en',
    cityId: 'douala',
    topics: ['careers'],
    consentVersion: NOTICE_VERSION,
    consentedAt: '2027-01-01T09:00:00.000Z',
    lastActiveAt: '2027-01-04T09:00:00.000Z',
    ...overrides,
  };
}

const text = (value: string): Inbound => ({ kind: 'text', text: value });
const tap = (replyId: string): Inbound => ({ kind: 'button', replyId });
const pick = (replyId: string): Inbound => ({ kind: 'list', replyId });

function ids(reply: Reply | undefined): string[] {
  if (!reply) return [];
  if (reply.kind === 'buttons') return reply.buttons.map((b) => b.id);
  if (reply.kind === 'list') return reply.rows.map((r) => r.id);
  return [];
}

function bodyOf(outcome: Outcome): string {
  return outcome.replies.map((r) => r.body).join('\n');
}

/** Every reply must fit Meta's limits; checked on each outcome below. */
function checked(outcome: Outcome): Outcome {
  for (const reply of outcome.replies) {
    assert.deepEqual(replyProblems(reply), [], JSON.stringify(reply));
  }
  return outcome;
}

const say = (
  input: Inbound,
  p: Profile | null,
  contact: { whatsapp: string | null; email: string | null } = CONTACT,
) => checked(respond(input, p, NOW, contact));

describe('catalog stays in step with the app', () => {
  it('offers the app launch cities', () => {
    assert.deepEqual(
      CITY_CHOICES.map((c) => c.id).sort(),
      QUICK_PICK_CITIES.map((c) => c.id).sort(),
    );
  });

  it('offers exactly the app topics, with the app labels', () => {
    assert.deepEqual(TOPICS.map((t) => t.id).sort(), [...TOPIC_IDS].sort());
    for (const topic of TOPICS) {
      const id = topic.id as keyof typeof en.topics;
      assert.equal(topic.label.en, en.topics[id], topic.id);
      assert.equal(topic.label.fr, fr.topics[id], topic.id);
    }
  });
});

describe('commands', () => {
  it('reads commands in either language, any case, with or without accents', () => {
    assert.equal(commandOf('STOP'), 'stop');
    assert.equal(commandOf(' arrêt '), 'stop');
    assert.equal(commandOf('Arret!'), 'stop');
    assert.equal(commandOf('Humain'), 'human');
    assert.equal(commandOf('événements'), 'events');
    assert.equal(commandOf('profil'), 'profile');
    assert.equal(commandOf('Modifier'), 'change');
    assert.equal(commandOf('aide'), 'help');
    assert.equal(commandOf('menu'), 'menu');
  });

  it('is not fooled by a command inside a sentence', () => {
    assert.equal(commandOf('please do not stop sending'), null);
    assert.equal(commandOf('hello'), null);
  });
});

describe('before consent nothing is stored', () => {
  it('greets an unknown person with the language choice', () => {
    const out = say(text('hi'), null);
    assert.deepEqual(ids(out.replies[0]), ['lang:fr', 'lang:en']);
    assert.deepEqual(out.effect, { kind: 'none' });
  });

  it('shows the notice with the age and consent choice in that language', () => {
    const out = say(tap('lang:fr'), null);
    assert.deepEqual(ids(out.replies.at(-1)), [
      'consent:yes:fr',
      'consent:no:fr',
    ]);
    assert.match(bodyOf(out), /18 ans/);
    assert.match(bodyOf(out), /STOP/);
    assert.match(bodyOf(out), /HUMAIN/);
    assert.deepEqual(out.effect, { kind: 'none' });
  });

  it('says goodbye and stores nothing on No', () => {
    const out = say(tap('consent:no:en'), null);
    assert.deepEqual(out.effect, { kind: 'none' });
    assert.match(bodyOf(out), /meyalo\.expo\.app/);
  });

  it('confirms that nothing was stored when STOP comes first', () => {
    const out = say(text('stop'), null);
    assert.deepEqual(out.effect, { kind: 'none' });
    assert.match(bodyOf(out), /nothing/i);
  });

  it('ignores a forged button id', () => {
    const out = say(tap('consent:yes:de'), null);
    assert.deepEqual(out.effect, { kind: 'none' });
    assert.deepEqual(ids(out.replies[0]), ['lang:fr', 'lang:en']);
  });
});

describe('consent and choices', () => {
  it('creates the profile on agreement and asks for the city', () => {
    const out = say(tap('consent:yes:en'), null);
    assert.deepEqual(out.effect, {
      kind: 'save',
      profile: {
        language: 'en',
        cityId: null,
        topics: [],
        consentVersion: NOTICE_VERSION,
        consentedAt: NOW.toISOString(),
        lastActiveAt: NOW.toISOString(),
      },
    });
    const cityIds = ids(out.replies.at(-1));
    for (const city of CITY_CHOICES)
      assert.ok(cityIds.includes(`city:${city.id}`));
    assert.ok(cityIds.includes('city:online'));
    assert.ok(cityIds.includes('city:other'));
  });

  it('saves the city, then offers topics on two pages that fit a list', () => {
    const out = say(pick('city:douala'), profile({ cityId: null, topics: [] }));
    assert.equal(out.effect.kind, 'save');
    if (out.effect.kind === 'save')
      assert.equal(out.effect.profile.cityId, 'douala');
    const first = ids(out.replies.at(-1));
    assert.ok(first.includes('topics:page:2'));
    const second = ids(
      say(pick('topics:page:2'), profile({ topics: [] })).replies.at(-1),
    );
    const all = [...first, ...second].filter((id) => id.startsWith('topic:'));
    assert.deepEqual(
      [...new Set(all)].sort(),
      TOPICS.map((t) => `topic:${t.id}`).sort(),
    );
  });

  it('adds topics one at a time, offers Done, and stops at three', () => {
    const one = say(pick('topic:careers'), profile({ topics: [] }));
    assert.equal(one.effect.kind, 'save');
    if (one.effect.kind === 'save')
      assert.deepEqual(one.effect.profile.topics, ['careers']);
    const next = ids(one.replies.at(-1));
    assert.ok(next.includes('topic:done'));
    assert.ok(!next.includes('topic:careers'));

    const three = say(
      pick('topic:health'),
      profile({ topics: ['careers', 'learning'] }),
    );
    if (three.effect.kind === 'save') {
      assert.deepEqual(three.effect.profile.topics, [
        'careers',
        'learning',
        'health',
      ]);
    }
    assert.ok(ids(three.replies.at(-1)).includes('menu:events'));

    const four = say(
      pick('topic:finance'),
      profile({ topics: ['careers', 'learning', 'health'] }),
    );
    if (four.effect.kind === 'save')
      assert.equal(four.effect.profile.topics.length, 3);
  });

  it('ignores an unknown topic or city id', () => {
    const out = say(pick('topic:religion'), profile({ topics: [] }));
    if (out.effect.kind === 'save')
      assert.deepEqual(out.effect.profile.topics, []);
    const city = say(pick('city:paris'), profile({ cityId: null, topics: [] }));
    if (city.effect.kind === 'save')
      assert.equal(city.effect.profile.cityId, null);
  });

  it('keeps asking for the city until there is one', () => {
    const out = say(text('events'), profile({ cityId: null, topics: [] }));
    assert.equal(out.events, undefined);
    assert.ok(ids(out.replies.at(-1)).includes('city:douala'));
  });
});

describe('using the assistant', () => {
  it('asks for matching events by city and topics', () => {
    const out = say(
      text('Events'),
      profile({ topics: ['careers', 'learning'] }),
    );
    assert.deepEqual(out.events, {
      cityId: 'douala',
      topics: ['careers', 'learning'],
    });
  });

  it('asks for every upcoming event in the city on "All upcoming"', () => {
    const out = say(tap('menu:all'), profile());
    assert.deepEqual(out.events, { cityId: 'douala', topics: null });
  });

  it("deletes the profile at once on STOP and confirms in the person's language", () => {
    const out = say(text('ARRÊT'), profile({ language: 'fr' }));
    assert.deepEqual(out.effect, { kind: 'delete' });
    assert.match(bodyOf(out), /supprim/i);
  });

  it('shows exactly what is stored on PROFILE', () => {
    const out = say(
      text('profile'),
      profile({ topics: ['careers', 'health'] }),
    );
    const body = bodyOf(out);
    assert.match(body, /Douala/);
    assert.match(body, /Careers/);
    assert.match(body, /Health/);
    assert.match(body, /English/);
  });

  it('starts the choices again on CHANGE', () => {
    const out = say(text('change'), profile());
    assert.equal(out.effect.kind, 'save');
    if (out.effect.kind === 'save') {
      assert.equal(out.effect.profile.cityId, null);
      assert.deepEqual(out.effect.profile.topics, []);
    }
    assert.ok(ids(out.replies.at(-1)).includes('city:douala'));
  });

  it('gives a way to reach a person on HUMAN, with or without a contact set', () => {
    assert.match(bodyOf(say(text('human'), profile())), /690 00 00 00/);
    assert.match(
      bodyOf(say(text('human'), profile(), NO_CONTACT)),
      /meyalo\.expo\.app/,
    );
    assert.match(
      bodyOf(say(text('humain'), null, NO_CONTACT)),
      /meyalo\.expo\.app/,
    );
  });

  it('answers a voice note or anything not understood with the menu', () => {
    const out = say({ kind: 'other' }, profile());
    assert.ok(ids(out.replies.at(-1)).includes('menu:events'));
  });

  it('marks the person active on every message', () => {
    const out = say(text('hello'), profile());
    assert.equal(out.effect.kind, 'save');
    if (out.effect.kind === 'save') {
      assert.equal(out.effect.profile.lastActiveAt, NOW.toISOString());
      assert.equal(out.effect.profile.consentedAt, '2027-01-01T09:00:00.000Z');
    }
  });

  it('speaks French to a French profile', () => {
    assert.match(
      bodyOf(say(text('aide'), profile({ language: 'fr' }))),
      /STOP/,
    );
    assert.match(
      bodyOf(say(text('menu'), profile({ language: 'fr' }))),
      /événements/i,
    );
  });
});
