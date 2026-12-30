// The conversation, as a pure function (spec FR5 to FR18): given what the
// person sent and their profile (or none), it returns the replies and what to
// do with the profile. No I/O here, so every path is tested in Node.
//
// Before consent nothing is stored: the language travels in the button ids
// ("lang:fr", then "consent:yes:fr"), so the conversation needs no memory.

import {
  CITY_CHOICES,
  cityName,
  isCityChoice,
  type Lang,
  MAX_TOPICS,
  TOPICS,
  topicById,
} from './catalog.ts';
import { COPY, commandOf, NOTICE_VERSION, t } from './copy.ts';
import { menuButtons, type Reply } from './format.ts';

export type { Reply } from './format.ts';

export interface Inbound {
  kind: 'text' | 'button' | 'list' | 'other';
  text?: string;
  replyId?: string;
}

/** What is stored for one person (whatsapp_profiles), apart from the key. */
export interface Profile {
  language: Lang;
  /** A launch city id, 'online' or 'other'; null until chosen. */
  cityId: string | null;
  topics: string[];
  consentVersion: string;
  consentedAt: string;
  lastActiveAt: string;
}

export interface Contact {
  whatsapp: string | null;
  email: string | null;
}

export type Effect =
  | { kind: 'none' }
  | { kind: 'save'; profile: Profile }
  | { kind: 'delete' };

export interface Outcome {
  replies: Reply[];
  effect: Effect;
  /** Set when the replies need matching events (handler fetches them). */
  events?: { cityId: string; topics: string[] | null };
}

const isLang = (value: string | undefined): value is Lang =>
  value === 'en' || value === 'fr';

/** Topics are offered on two fixed pages, so a list never has more than
 *  10 rows: 8 topics, "More topics" and "Done" on the first. */
const PAGES = [TOPICS.slice(0, 8), TOPICS.slice(8)];

function welcome(): Reply {
  return {
    kind: 'buttons',
    body: COPY.welcome,
    buttons: [...COPY.langButtons],
  };
}

function notice(lang: Lang): Reply {
  const copy = t(lang);
  return {
    kind: 'buttons',
    body: copy.notice,
    buttons: [
      { id: `consent:yes:${lang}`, title: copy.agree },
      { id: `consent:no:${lang}`, title: copy.decline },
    ],
  };
}

function cityList(lang: Lang): Reply {
  const copy = t(lang);
  return {
    kind: 'list',
    body: copy.askCity,
    button: copy.cityButton,
    rows: [
      ...CITY_CHOICES.map((city) => ({
        id: `city:${city.id}`,
        title: city.name,
      })),
      { id: 'city:online', title: copy.online },
      { id: 'city:other', title: copy.other, description: copy.otherHint },
    ],
  };
}

function topicList(lang: Lang, chosen: readonly string[], page: 1 | 2): Reply {
  const copy = t(lang);
  const rows = PAGES[page - 1]
    .filter((topic) => !chosen.includes(topic.id))
    .map((topic) => {
      const title = topic.title?.[lang] ?? topic.label[lang];
      return {
        id: `topic:${topic.id}`,
        title,
        ...(title !== topic.label[lang]
          ? { description: topic.label[lang] }
          : {}),
      };
    });
  rows.push(
    page === 1
      ? { id: 'topics:page:2', title: copy.moreTopics }
      : { id: 'topics:page:1', title: copy.back },
  );
  if (chosen.length > 0) rows.push({ id: 'topic:done', title: copy.done });
  return {
    kind: 'list',
    body: copy.askTopics(chosen.length),
    button: copy.topicsButton,
    rows,
  };
}

function profileText(profile: Profile): Reply {
  const lang = profile.language;
  const copy = t(lang);
  const topics =
    profile.topics
      .map((id) => topicById(id)?.label[lang])
      .filter(Boolean)
      .join(', ') || '—';
  const date = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Douala',
  }).format(new Date(profile.consentedAt));
  return {
    kind: 'text',
    body: copy.profile(
      copy.languageName,
      cityName(profile.cityId, lang),
      topics,
      date,
    ),
  };
}

/** The next step of setting up, or the menu when the profile is complete. */
function nextStep(profile: Profile): Reply {
  if (!profile.cityId) return cityList(profile.language);
  if (profile.topics.length === 0) return topicList(profile.language, [], 1);
  return menuButtons(profile.language);
}

function beforeConsent(input: Inbound, contact: Contact): Outcome {
  const none: Effect = { kind: 'none' };
  const command = input.text ? commandOf(input.text) : null;
  if (command === 'stop') {
    return {
      replies: [{ kind: 'text', body: COPY.nothingStored }],
      effect: none,
    };
  }
  if (command === 'human') {
    return {
      replies: [
        {
          kind: 'text',
          body: `${t('en').human(contact.whatsapp, contact.email)}\n\n${t('fr').human(contact.whatsapp, contact.email)}`,
        },
      ],
      effect: none,
    };
  }
  const [step, answer, lang] = (input.replyId ?? '').split(':');
  if (step === 'lang' && isLang(answer)) {
    return { replies: [notice(answer)], effect: none };
  }
  if (step === 'consent' && isLang(lang)) {
    if (answer === 'no') {
      return {
        replies: [{ kind: 'text', body: t(lang).goodbye }],
        effect: none,
      };
    }
  }
  return { replies: [welcome()], effect: none };
}

export function respond(
  input: Inbound,
  profile: Profile | null,
  now: Date,
  contact: Contact,
): Outcome {
  const at = now.toISOString();

  if (!profile) {
    const [step, answer, lang] = (input.replyId ?? '').split(':');
    if (
      input.kind === 'button' &&
      step === 'consent' &&
      answer === 'yes' &&
      isLang(lang)
    ) {
      const created: Profile = {
        language: lang,
        cityId: null,
        topics: [],
        consentVersion: NOTICE_VERSION,
        consentedAt: at,
        lastActiveAt: at,
      };
      return {
        replies: [cityList(lang)],
        effect: { kind: 'save', profile: created },
      };
    }
    return beforeConsent(input, contact);
  }

  const lang = profile.language;
  const copy = t(lang);
  // Every message counts as activity (90-day deletion, FR17).
  let next: Profile = { ...profile, lastActiveAt: at };
  const save = (replies: Reply[], extra: Partial<Outcome> = {}): Outcome => ({
    replies,
    effect: { kind: 'save', profile: next },
    ...extra,
  });

  const command =
    input.kind === 'text' && input.text ? commandOf(input.text) : null;
  const id = input.replyId ?? '';

  if (command === 'stop') {
    return {
      replies: [{ kind: 'text', body: copy.stopped }],
      effect: { kind: 'delete' },
    };
  }
  if (command === 'help') return save([{ kind: 'text', body: copy.help }]);
  if (command === 'human' || id === 'menu:human') {
    return save([
      { kind: 'text', body: copy.human(contact.whatsapp, contact.email) },
    ]);
  }
  if (command === 'profile') return save([profileText(next)]);
  if (command === 'change' || id === 'menu:change') {
    next = { ...next, cityId: null, topics: [] };
    return save([cityList(lang)]);
  }

  if (id.startsWith('city:')) {
    const cityId = id.slice('city:'.length);
    if (isCityChoice(cityId)) next = { ...next, cityId };
    return save([nextStep(next)]);
  }
  if (id === 'topics:page:1' || id === 'topics:page:2') {
    return save([topicList(lang, next.topics, id.endsWith('2') ? 2 : 1)]);
  }
  if (id === 'topic:done') return save([nextStep(next)]);
  if (id.startsWith('topic:')) {
    const topicId = id.slice('topic:'.length);
    if (
      topicById(topicId) &&
      !next.topics.includes(topicId) &&
      next.topics.length < MAX_TOPICS
    ) {
      next = { ...next, topics: [...next.topics, topicId] };
    }
    if (next.topics.length >= MAX_TOPICS) return save([menuButtons(lang)]);
    const page = PAGES[1].some((topic) => topic.id === topicId) ? 2 : 1;
    return save([topicList(lang, next.topics, page)]);
  }

  // Using it needs a city and at least one topic first.
  if (!next.cityId || next.topics.length === 0) return save([nextStep(next)]);

  if (command === 'events' || id === 'menu:events') {
    return save([], { events: { cityId: next.cityId, topics: next.topics } });
  }
  if (id === 'menu:all') {
    return save([], { events: { cityId: next.cityId, topics: null } });
  }
  // Menu, greetings, voice notes, anything else.
  return save([menuButtons(lang)]);
}
