// The webhook's request handling, with every outside dependency injected
// (database, Meta, clock, logs), so it is tested in Node without either.
// index.ts gives it the real ones. Spec FR2, FR3, FR4, NFR "Logging".

import { type Contact, type Profile, respond } from './conversation.ts';
import {
  type EventRow,
  eventReplies,
  type Reply,
  replyProblems,
  SHOWN_EVENTS,
} from './format.ts';
import { parseInbound } from './parse.ts';
import { hmacHex, verifySignature } from './signature.ts';

/** Log lines carry an outcome code and counts only: never a phone number,
 *  message text, token or error message (errors can contain any of them). */
export type LogLine = { code: string } & Record<string, string | number>;

export interface WebhookDeps {
  appSecret: string;
  /** Keys the phone-number and message-id hashes (WHATSAPP_PHONE_KEY). */
  keySecret: string;
  baseUrl: string;
  contact: Contact;
  now(): Date;
  /** Records a message key; false when it was already there (a retry). */
  markSeen(messageKey: string): Promise<boolean>;
  unmarkSeen(messageKey: string): Promise<void>;
  loadProfile(phoneKey: string): Promise<Profile | null>;
  saveProfile(phoneKey: string, profile: Profile): Promise<void>;
  deleteProfile(phoneKey: string): Promise<void>;
  matchingEvents(
    cityId: string,
    topics: string[] | null,
    limit: number,
  ): Promise<EventRow[]>;
  send(to: string, reply: Reply): Promise<void>;
  log(line: LogLine): void;
}

/**
 * Returns the HTTP status for Meta:
 * - 401: bad or missing signature; nothing else happens.
 * - 400: signed, but not JSON.
 * - 500: the database failed; the message is forgotten so Meta's retry is
 *   handled as new.
 * - 200: handled (including duplicates and status updates).
 */
export async function handleWebhook(
  rawBody: string,
  signature: string | null,
  deps: WebhookDeps,
): Promise<number> {
  if (!(await verifySignature(rawBody, signature, deps.appSecret))) {
    deps.log({ code: 'bad_signature' });
    return 401;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    deps.log({ code: 'bad_json' });
    return 400;
  }

  for (const message of parseInbound(payload)) {
    const messageKey = await hmacHex(
      deps.keySecret,
      `msg:${message.messageId}`,
    );
    let replies: Reply[];
    try {
      if (!(await deps.markSeen(messageKey))) {
        deps.log({ code: 'duplicate' });
        continue;
      }
      const phoneKey = await hmacHex(deps.keySecret, message.from);
      const profile = await deps.loadProfile(phoneKey);
      const outcome = respond(message, profile, deps.now(), deps.contact);

      if (outcome.effect.kind === 'save')
        await deps.saveProfile(phoneKey, outcome.effect.profile);
      if (outcome.effect.kind === 'delete') await deps.deleteProfile(phoneKey);

      replies = outcome.replies;
      if (outcome.events && profile) {
        // One more than shown, to know whether to link to the full list.
        const rows = await deps.matchingEvents(
          outcome.events.cityId,
          outcome.events.topics,
          SHOWN_EVENTS + 1,
        );
        replies = eventReplies(
          profile.language,
          rows,
          rows.length > SHOWN_EVENTS,
          deps.baseUrl,
        );
      }
      deps.log({
        code: 'handled',
        kind: message.kind,
        effect: outcome.effect.kind,
      });
    } catch {
      // Forget the message so Meta's retry is processed; if this also fails,
      // the retry is skipped as a duplicate, which beats a double reply.
      await deps.unmarkSeen(messageKey).catch(() => undefined);
      deps.log({ code: 'store_failed' });
      return 500;
    }

    // Sending failures are logged, not retried: Meta would resend the whole
    // message and the person could get the same answer twice.
    for (const reply of replies) {
      const problems = replyProblems(reply);
      if (problems.length > 0) {
        deps.log({ code: 'reply_invalid', problems: problems.length });
        continue;
      }
      try {
        await deps.send(message.from, reply);
      } catch {
        deps.log({ code: 'send_failed' });
      }
    }
  }
  return 200;
}
