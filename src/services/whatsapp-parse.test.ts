import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseInbound } from '../../supabase/functions/whatsapp-webhook/parse.ts';

/** The envelope Meta wraps every webhook in. */
function envelope(value: Record<string, unknown>) {
  return {
    object: 'whatsapp_business_account',
    entry: [{ id: 'waba', changes: [{ field: 'messages', value }] }],
  };
}

const FROM = '237690000001';

describe('parse inbound messages', () => {
  it('reads a text message', () => {
    const out = parseInbound(
      envelope({
        messages: [
          {
            from: FROM,
            id: 'wamid.1',
            type: 'text',
            text: { body: ' Hello ' },
          },
        ],
      }),
    );
    assert.deepEqual(out, [
      { messageId: 'wamid.1', from: FROM, kind: 'text', text: 'Hello' },
    ]);
  });

  it('reads a reply button and a list choice by their ids', () => {
    const out = parseInbound(
      envelope({
        messages: [
          {
            from: FROM,
            id: 'wamid.2',
            type: 'interactive',
            interactive: {
              type: 'button_reply',
              button_reply: { id: 'lang:fr', title: 'Français' },
            },
          },
          {
            from: FROM,
            id: 'wamid.3',
            type: 'interactive',
            interactive: {
              type: 'list_reply',
              list_reply: { id: 'city:douala', title: 'Douala' },
            },
          },
        ],
      }),
    );
    assert.deepEqual(out, [
      { messageId: 'wamid.2', from: FROM, kind: 'button', replyId: 'lang:fr' },
      {
        messageId: 'wamid.3',
        from: FROM,
        kind: 'list',
        replyId: 'city:douala',
      },
    ]);
  });

  it('marks voice, images and stickers as other, without their content', () => {
    const out = parseInbound(
      envelope({
        messages: [
          { from: FROM, id: 'wamid.4', type: 'audio', audio: { id: 'media' } },
        ],
      }),
    );
    assert.deepEqual(out, [
      { messageId: 'wamid.4', from: FROM, kind: 'other' },
    ]);
  });

  it('ignores delivery and read statuses', () => {
    const out = parseInbound(
      envelope({ statuses: [{ id: 'wamid.5', status: 'read' }] }),
    );
    assert.deepEqual(out, []);
  });

  it('ignores anything that is not a WhatsApp messages change', () => {
    assert.deepEqual(parseInbound({ object: 'page', entry: [] }), []);
    assert.deepEqual(parseInbound(null), []);
    assert.deepEqual(parseInbound('nonsense'), []);
    assert.deepEqual(
      parseInbound({
        object: 'whatsapp_business_account',
        entry: [{ changes: [{ field: 'account_update', value: {} }] }],
      }),
      [],
    );
  });

  it('skips a message without a sender or id', () => {
    const out = parseInbound(
      envelope({ messages: [{ type: 'text', text: { body: 'x' } }] }),
    );
    assert.deepEqual(out, []);
  });

  it('caps a very long text, so nothing huge reaches the matcher', () => {
    const out = parseInbound(
      envelope({
        messages: [
          {
            from: FROM,
            id: 'w',
            type: 'text',
            text: { body: 'a'.repeat(5000) },
          },
        ],
      }),
    );
    assert.equal(out[0]?.text?.length, 200);
  });
});
