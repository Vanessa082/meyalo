import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import type {
  Profile,
  Reply,
} from '../../supabase/functions/whatsapp-webhook/conversation.ts';
import type { EventRow } from '../../supabase/functions/whatsapp-webhook/format.ts';
import {
  handleWebhook,
  type WebhookDeps,
} from '../../supabase/functions/whatsapp-webhook/handler.ts';

const APP_SECRET = 'app-secret';
const FROM = '237690000001';
const NOW = new Date('2027-01-05T10:00:00Z');

function sign(body: string): string {
  return `sha256=${createHmac('sha256', APP_SECRET).update(body).digest('hex')}`;
}

function textBody(id: string, body: string, from = FROM): string {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [
      {
        changes: [
          {
            field: 'messages',
            value: {
              messages: [{ from, id, type: 'text', text: { body } }],
            },
          },
        ],
      },
    ],
  });
}

/** An in-memory stand-in for the database, Meta and the logs. */
function fake(overrides: Partial<WebhookDeps> = {}) {
  const profiles = new Map<string, Profile>();
  const seen = new Set<string>();
  const sent: { to: string; reply: Reply }[] = [];
  const logs: string[] = [];
  const deps: WebhookDeps = {
    appSecret: APP_SECRET,
    keySecret: 'key-secret',
    baseUrl: 'https://meyalo.expo.app',
    contact: { whatsapp: null, email: null },
    now: () => NOW,
    markSeen: async (key) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
    unmarkSeen: async (key) => {
      seen.delete(key);
    },
    loadProfile: async (key) => profiles.get(key) ?? null,
    saveProfile: async (key, profile) => {
      profiles.set(key, profile);
    },
    deleteProfile: async (key) => {
      profiles.delete(key);
    },
    matchingEvents: async (): Promise<EventRow[]> => [],
    send: async (to, reply) => {
      sent.push({ to, reply });
    },
    log: (line) => {
      logs.push(JSON.stringify(line));
    },
    ...overrides,
  };
  return { deps, profiles, seen, sent, logs };
}

describe('webhook handler', () => {
  it('refuses an unsigned or wrongly signed request, and does nothing', async () => {
    const { deps, sent, seen } = fake();
    const body = textBody('w1', 'hi');
    assert.equal(await handleWebhook(body, null, deps), 401);
    assert.equal(await handleWebhook(body, sign(`${body}x`), deps), 401);
    assert.equal(sent.length, 0);
    assert.equal(seen.size, 0);
  });

  it('answers a first message and keeps nothing about the person', async () => {
    const { deps, sent, profiles } = fake();
    const body = textBody('w1', 'hi');
    assert.equal(await handleWebhook(body, sign(body), deps), 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.to, FROM);
    assert.equal(profiles.size, 0);
  });

  it('sends one reply even when Meta delivers the same message twice', async () => {
    const { deps, sent } = fake();
    const body = textBody('w1', 'hi');
    await handleWebhook(body, sign(body), deps);
    await handleWebhook(body, sign(body), deps);
    assert.equal(sent.length, 1);
  });

  it('stores the profile under a keyed hash, never the phone number', async () => {
    const { deps, profiles } = fake();
    const body = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                messages: [
                  {
                    from: FROM,
                    id: 'w2',
                    type: 'interactive',
                    interactive: {
                      type: 'button_reply',
                      button_reply: { id: 'consent:yes:en', title: 'I agree' },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    assert.equal(await handleWebhook(body, sign(body), deps), 200);
    const [key] = [...profiles.keys()];
    assert.match(key ?? '', /^[0-9a-f]{64}$/);
    assert.ok(!(key ?? '').includes(FROM));
    assert.ok(!JSON.stringify([...profiles.values()]).includes(FROM));
  });

  it('fetches events for "events" and sends them', async () => {
    const asked: unknown[] = [];
    const { deps, sent, profiles } = fake({
      matchingEvents: async (cityId, topics, limit) => {
        asked.push({ cityId, topics, limit });
        return [
          {
            id: 'e1',
            title: 'Job fair',
            start_at: '2027-01-12T08:00:00Z',
            timezone: 'Africa/Douala',
            city: 'Douala',
            format: 'in_person',
          },
        ];
      },
    });
    const key = createHmac('sha256', 'key-secret').update(FROM).digest('hex');
    profiles.set(key, {
      language: 'en',
      cityId: 'douala',
      topics: ['careers'],
      consentVersion: 'v',
      consentedAt: NOW.toISOString(),
      lastActiveAt: NOW.toISOString(),
    });
    const body = textBody('w3', 'events');
    assert.equal(await handleWebhook(body, sign(body), deps), 200);
    // One more than shown, to know whether to link to the full list.
    assert.deepEqual(asked, [
      { cityId: 'douala', topics: ['careers'], limit: 6 },
    ]);
    assert.match(sent.map((s) => s.reply.body).join(' '), /Job fair/);
  });

  it('answers 500 and forgets the message when the database fails, so Meta retries', async () => {
    const { deps, seen, sent } = fake({
      loadProfile: async () => {
        throw new Error('database down');
      },
    });
    const body = textBody('w4', 'hi');
    assert.equal(await handleWebhook(body, sign(body), deps), 500);
    assert.equal(seen.size, 0);
    assert.equal(sent.length, 0);
  });

  it('logs a failed send and carries on, without retry storms', async () => {
    const { deps, logs } = fake({
      send: async () => {
        throw new Error('meta 400');
      },
    });
    const body = textBody('w5', 'hi');
    assert.equal(await handleWebhook(body, sign(body), deps), 200);
    assert.ok(logs.some((line) => line.includes('send_failed')));
  });

  it('never logs a phone number or what the person wrote', async () => {
    const { deps, logs } = fake({
      send: async () => {
        throw new Error(`could not reach ${FROM}`);
      },
    });
    const body = textBody('w6', 'my secret message');
    await handleWebhook(body, sign(body), deps);
    const all = logs.join('\n');
    assert.ok(logs.length > 0);
    assert.ok(!all.includes(FROM));
    assert.ok(!all.includes('my secret message'));
    assert.ok(!all.includes('could not reach'));
  });

  it('answers 200 to a status update and sends nothing', async () => {
    const { deps, sent } = fake();
    const body = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: { statuses: [{ id: 'x', status: 'read' }] },
            },
          ],
        },
      ],
    });
    assert.equal(await handleWebhook(body, sign(body), deps), 200);
    assert.equal(sent.length, 0);
  });

  it('answers 400 to a signed body that is not JSON', async () => {
    const { deps } = fake();
    assert.equal(await handleWebhook('not json', sign('not json'), deps), 400);
  });
});
