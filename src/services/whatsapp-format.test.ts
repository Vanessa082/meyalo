import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type EventRow,
  eventReplies,
  replyProblems,
} from '../../supabase/functions/whatsapp-webhook/format.ts';

const BASE = 'https://meyalo.expo.app';

function event(overrides: Partial<EventRow> = {}): EventRow {
  return {
    id: 'e1',
    title: 'Data analysis workshop',
    start_at: '2027-01-09T08:00:00Z',
    timezone: 'Africa/Douala',
    city: 'Douala',
    format: 'in_person',
    ...overrides,
  };
}

describe('event replies', () => {
  it('lists each event with its local date, place and page link', () => {
    const [list] = eventReplies('en', [event()], false, BASE);
    assert.equal(list?.kind, 'text');
    assert.match(list?.body ?? '', /Data analysis workshop/);
    // 08:00 UTC is 09:00 in Douala.
    assert.match(list?.body ?? '', /09:00/);
    assert.match(list?.body ?? '', /Douala/);
    assert.match(list?.body ?? '', /https:\/\/meyalo\.expo\.app\/event\/e1/);
  });

  it("says Online for virtual events, in the person's language", () => {
    const [fr] = eventReplies(
      'fr',
      [event({ format: 'virtual', city: null })],
      false,
      BASE,
    );
    assert.match(fr?.body ?? '', /En ligne/);
  });

  it('shows at most five and links to all events when there are more', () => {
    const many = Array.from({ length: 6 }, (_, i) => event({ id: `e${i}` }));
    const [list] = eventReplies('en', many, true, BASE);
    assert.equal((list?.body.match(/\/event\//g) ?? []).length, 5);
    assert.match(list?.body ?? '', /https:\/\/meyalo\.expo\.app\/events\//);
  });

  it('offers all events in the city or new topics when nothing matches', () => {
    const replies = eventReplies('en', [], false, BASE);
    const last = replies.at(-1);
    assert.equal(last?.kind, 'buttons');
    if (last?.kind === 'buttons') {
      assert.deepEqual(
        last.buttons.map((b) => b.id),
        ['menu:all', 'menu:change'],
      );
    }
  });

  it('escapes an id that is not a plain id, so the link cannot be bent', () => {
    const [list] = eventReplies('en', [event({ id: 'a b/../c' })], false, BASE);
    assert.match(list?.body ?? '', /\/event\/a%20b%2F\.\.%2Fc/);
  });

  it('cuts a very long title', () => {
    const [list] = eventReplies(
      'en',
      [event({ title: 'x'.repeat(500) })],
      false,
      BASE,
    );
    assert.ok(!(list?.body ?? '').includes('x'.repeat(201)));
  });

  it('keeps every reply inside Meta limits', () => {
    const many = Array.from({ length: 6 }, (_, i) =>
      event({ id: `e${i}`, title: 'y'.repeat(300) }),
    );
    for (const reply of eventReplies('fr', many, true, BASE)) {
      assert.deepEqual(replyProblems(reply), []);
    }
  });
});

describe('reply limits', () => {
  it('flags a button title that is too long and too many buttons', () => {
    const problems = replyProblems({
      kind: 'buttons',
      body: 'b',
      buttons: [
        { id: 'a', title: 'x'.repeat(21) },
        { id: 'b', title: 'b' },
        { id: 'c', title: 'c' },
        { id: 'd', title: 'd' },
      ],
    });
    assert.ok(problems.length >= 2);
  });

  it('flags a list with more than ten rows or a long row title', () => {
    const rows = Array.from({ length: 11 }, (_, i) => ({
      id: `r${i}`,
      title: 'r',
    }));
    assert.ok(
      replyProblems({ kind: 'list', body: 'b', button: 'Pick', rows }).length >
        0,
    );
    assert.ok(
      replyProblems({
        kind: 'list',
        body: 'b',
        button: 'Pick',
        rows: [{ id: 'r', title: 'r'.repeat(25) }],
      }).length > 0,
    );
  });
});
