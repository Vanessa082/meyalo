// Turns a WhatsApp Cloud API webhook payload into the inbound messages the
// assistant answers (spec FR4, FR16). Anything unexpected is dropped rather
// than guessed at: the payload is input from the internet, even when signed.

export interface InboundMessage {
  messageId: string;
  /** The sender's WhatsApp number (digits). Used to reply, never stored. */
  from: string;
  kind: 'text' | 'button' | 'list' | 'other';
  text?: string;
  replyId?: string;
}

/** Longer text is never needed: commands are one or two words. */
const MAX_TEXT = 200;
const MAX_ID = 256;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

const shortString = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.length > 0 && value.length <= max
    ? value
    : null;

function readMessage(raw: unknown): InboundMessage | null {
  if (!isObject(raw)) return null;
  const messageId = shortString(raw.id, MAX_ID);
  const from = shortString(raw.from, 32);
  if (!messageId || !from) return null;
  const base = { messageId, from };

  if (raw.type === 'text' && isObject(raw.text)) {
    const body = typeof raw.text.body === 'string' ? raw.text.body.trim() : '';
    return { ...base, kind: 'text', text: body.slice(0, MAX_TEXT) };
  }

  if (raw.type === 'interactive' && isObject(raw.interactive)) {
    const { interactive } = raw;
    const button = isObject(interactive.button_reply)
      ? shortString(interactive.button_reply.id, MAX_ID)
      : null;
    if (interactive.type === 'button_reply' && button) {
      return { ...base, kind: 'button', replyId: button };
    }
    const row = isObject(interactive.list_reply)
      ? shortString(interactive.list_reply.id, MAX_ID)
      : null;
    if (interactive.type === 'list_reply' && row) {
      return { ...base, kind: 'list', replyId: row };
    }
  }

  // Voice, image, sticker, location...: answered with the menu, content unread.
  return { ...base, kind: 'other' };
}

export function parseInbound(payload: unknown): InboundMessage[] {
  if (!isObject(payload) || payload.object !== 'whatsapp_business_account') {
    return [];
  }
  const messages: InboundMessage[] = [];
  for (const entry of asArray(payload.entry)) {
    if (!isObject(entry)) continue;
    for (const change of asArray(entry.changes)) {
      if (!isObject(change) || change.field !== 'messages') continue;
      if (!isObject(change.value)) continue;
      // `statuses` (sent, delivered, read) are ignored on purpose.
      for (const raw of asArray(change.value.messages)) {
        const message = readMessage(raw);
        if (message) messages.push(message);
      }
    }
  }
  return messages;
}
