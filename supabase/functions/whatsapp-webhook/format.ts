// Reply shapes, Meta's size limits, and the events message (spec FR11, FR12).

import type { Lang } from './catalog.ts';
import { t } from './copy.ts';

export type Reply =
  | { kind: 'text'; body: string }
  | { kind: 'buttons'; body: string; buttons: { id: string; title: string }[] }
  | {
      kind: 'list';
      body: string;
      button: string;
      rows: { id: string; title: string; description?: string }[];
    };

/**
 * WhatsApp Cloud API limits for interactive messages. VERIFY against Meta's
 * docs before launch (docs/launch-plan.md, WhatsApp assistant): they were
 * written from memory because developers.facebook.com could not be reached
 * from the build machine on 30 December 2026.
 */
export const LIMITS = {
  textBody: 4096,
  interactiveBody: 1024,
  buttons: 3,
  buttonTitle: 20,
  listRows: 10,
  listButton: 20,
  rowTitle: 24,
  rowDescription: 72,
  replyId: 200,
} as const;

/** What is wrong with a reply, or nothing. Every reply is checked before it
 *  is sent, and in tests. */
export function replyProblems(reply: Reply): string[] {
  const problems: string[] = [];
  const tooLong = (what: string, value: string, max: number) => {
    if ([...value].length > max) problems.push(`${what} longer than ${max}`);
  };
  if (!reply.body.trim()) problems.push('empty body');
  if (reply.kind === 'text') {
    tooLong('text', reply.body, LIMITS.textBody);
    return problems;
  }
  tooLong('body', reply.body, LIMITS.interactiveBody);
  if (reply.kind === 'buttons') {
    if (reply.buttons.length < 1 || reply.buttons.length > LIMITS.buttons) {
      problems.push(`buttons must be 1 to ${LIMITS.buttons}`);
    }
    for (const button of reply.buttons) {
      tooLong(`button ${button.id}`, button.title, LIMITS.buttonTitle);
      tooLong(`id ${button.id}`, button.id, LIMITS.replyId);
    }
  } else {
    tooLong('list button', reply.button, LIMITS.listButton);
    if (reply.rows.length < 1 || reply.rows.length > LIMITS.listRows) {
      problems.push(`rows must be 1 to ${LIMITS.listRows}`);
    }
    for (const row of reply.rows) {
      tooLong(`row ${row.id}`, row.title, LIMITS.rowTitle);
      if (row.description) {
        tooLong(
          `row ${row.id} description`,
          row.description,
          LIMITS.rowDescription,
        );
      }
      tooLong(`id ${row.id}`, row.id, LIMITS.replyId);
    }
  }
  return problems;
}

/** The columns read from whatsapp_matching_events. */
export interface EventRow {
  id: string;
  title: string;
  start_at: string;
  timezone: string | null;
  city: string | null;
  format: 'in_person' | 'virtual' | 'hybrid';
}

export const SHOWN_EVENTS = 5;
const MAX_TITLE = 200;

export function menuButtons(lang: Lang): Reply {
  const copy = t(lang);
  return {
    kind: 'buttons',
    body: copy.menu,
    buttons: [
      { id: 'menu:events', title: copy.showEvents },
      { id: 'menu:change', title: copy.changeChoices },
      { id: 'menu:human', title: copy.talkToPerson },
    ],
  };
}

function when(event: EventRow, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: event.timezone || 'Africa/Douala',
  }).format(new Date(event.start_at));
}

/** Titles come from the database: one line, no WhatsApp bold markers, capped. */
function cleanTitle(title: string): string {
  const flat = title
    .replace(/[\r\n*_~`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > MAX_TITLE ? `${flat.slice(0, MAX_TITLE - 1)}…` : flat;
}

export function eventLine(
  event: EventRow,
  lang: Lang,
  baseUrl: string,
): string {
  const place =
    event.format === 'virtual' || !event.city
      ? t(lang).online_place
      : event.city;
  const url = `${baseUrl.replace(/\/$/, '')}/event/${encodeURIComponent(event.id)}`;
  return `*${cleanTitle(event.title)}*\n${when(event, lang)} · ${place}\n${url}`;
}

/** The answer to EVENTS: up to five, a link to all of them when there are
 *  more, then the menu. With none, the two ways forward (FR12). */
export function eventReplies(
  lang: Lang,
  events: readonly EventRow[],
  hasMore: boolean,
  baseUrl: string,
): Reply[] {
  const copy = t(lang);
  if (events.length === 0) {
    return [
      {
        kind: 'buttons',
        body: copy.noMatch,
        buttons: [
          { id: 'menu:all', title: copy.allInCity },
          { id: 'menu:change', title: copy.changeTopics },
        ],
      },
    ];
  }
  const lines = events
    .slice(0, SHOWN_EVENTS)
    .map((event) => eventLine(event, lang, baseUrl));
  const more = hasMore
    ? `\n\n${copy.more} ${baseUrl.replace(/\/$/, '')}/events/`
    : '';
  return [
    {
      kind: 'text',
      body: `${copy.eventsTitle}\n\n${lines.join('\n\n')}${more}`,
    },
    menuButtons(lang),
  ];
}
