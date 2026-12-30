// Deno entry for the WhatsApp assistant webhook. The logic lives in
// handler.ts and the modules it imports, tested with Node; this file only
// wires it to Supabase (service role) and the WhatsApp Cloud API.
// Configuration: docs/whatsapp-assistant-setup.md.

import { createClient } from 'npm:@supabase/supabase-js@2';
import type { Profile } from './conversation.ts';
import { SITE } from './copy.ts';
import type { EventRow, Reply } from './format.ts';
import { handleWebhook, type LogLine } from './handler.ts';

/** Every value is required. A missing one turns the whole function off
 *  (503) instead of half-working: fail closed. */
const REQUIRED = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'WHATSAPP_APP_SECRET',
  'WHATSAPP_VERIFY_TOKEN',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_PHONE_KEY',
  'WHATSAPP_GRAPH_VERSION',
] as const;

const env = Object.fromEntries(
  REQUIRED.map((name) => [name, Deno.env.get(name) ?? '']),
) as Record<(typeof REQUIRED)[number], string>;
const missing = REQUIRED.filter((name) => !env[name]);

/** Only for a local test against a stub; production uses Meta's host. */
const apiBase =
  Deno.env.get('WHATSAPP_API_BASE') || 'https://graph.facebook.com';
const apiBaseAllowed =
  apiBase === 'https://graph.facebook.com' ||
  /^http:\/\/(localhost|127\.0\.0\.1|host\.docker\.internal)(:\d+)?$/.test(
    apiBase,
  );
const graphVersionValid = /^v\d+\.\d+$/.test(env.WHATSAPP_GRAPH_VERSION);

const log = (line: LogLine) =>
  console.log(JSON.stringify({ fn: 'whatsapp-webhook', ...line }));

const configured = missing.length === 0 && apiBaseAllowed && graphVersionValid;

if (!configured) {
  // Names only, never values.
  log({
    code: 'misconfigured',
    missing: missing.join(','),
    apiBaseAllowed: String(apiBaseAllowed),
    graphVersionValid: String(graphVersionValid),
  });
}

// createClient throws on an empty URL, so a missing value would crash the
// function instead of answering 503. Use a placeholder; it is never called
// while unconfigured, because every request is refused first.
const admin = createClient(
  env.SUPABASE_URL || 'http://unconfigured.invalid',
  env.SUPABASE_SERVICE_ROLE_KEY || 'unconfigured',
  { auth: { persistSession: false } },
);

/** Converts a reply to the Cloud API message body. */
function messageBody(to: string, reply: Reply): Record<string, unknown> {
  const base = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
  };
  if (reply.kind === 'text') {
    return {
      ...base,
      type: 'text',
      text: { body: reply.body, preview_url: false },
    };
  }
  if (reply.kind === 'buttons') {
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: reply.body },
        action: {
          buttons: reply.buttons.map((b) => ({
            type: 'reply',
            reply: { id: b.id, title: b.title },
          })),
        },
      },
    };
  }
  return {
    ...base,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: reply.body },
      action: { button: reply.button, sections: [{ rows: reply.rows }] },
    },
  };
}

async function send(to: string, reply: Reply): Promise<void> {
  const url = `${apiBase}/${env.WHATSAPP_GRAPH_VERSION}/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(messageBody(to, reply)),
    signal: AbortSignal.timeout(8000),
  });
  // The body can echo the number; only the status leaves this function.
  await response.body?.cancel();
  if (!response.ok) throw new Error(`send ${response.status}`);
}

type ProfileRow = {
  language: 'en' | 'fr';
  city_id: string | null;
  topics: string[];
  consent_version: string;
  consented_at: string;
  last_active_at: string;
};

const deps = {
  appSecret: env.WHATSAPP_APP_SECRET,
  keySecret: env.WHATSAPP_PHONE_KEY,
  baseUrl: SITE,
  contact: {
    whatsapp: Deno.env.get('WHATSAPP_CONTACT_NUMBER') || null,
    email: Deno.env.get('WHATSAPP_CONTACT_EMAIL') || null,
  },
  now: () => new Date(),
  async markSeen(messageKey: string) {
    const { error } = await admin
      .from('whatsapp_seen_messages')
      .insert({ message_key: messageKey });
    if (!error) return true;
    if (error.code === '23505') return false; // unique violation: already seen
    throw error;
  },
  async unmarkSeen(messageKey: string) {
    const { error } = await admin
      .from('whatsapp_seen_messages')
      .delete()
      .eq('message_key', messageKey);
    if (error) throw error;
  },
  async loadProfile(phoneKey: string): Promise<Profile | null> {
    const { data, error } = await admin
      .from('whatsapp_profiles')
      .select(
        'language, city_id, topics, consent_version, consented_at, last_active_at',
      )
      .eq('phone_key', phoneKey)
      .maybeSingle<ProfileRow>();
    if (error) throw error;
    if (!data) return null;
    return {
      language: data.language,
      cityId: data.city_id,
      topics: data.topics ?? [],
      consentVersion: data.consent_version,
      consentedAt: data.consented_at,
      lastActiveAt: data.last_active_at,
    };
  },
  async saveProfile(phoneKey: string, profile: Profile) {
    const { error } = await admin.from('whatsapp_profiles').upsert({
      phone_key: phoneKey,
      language: profile.language,
      city_id: profile.cityId,
      topics: profile.topics,
      consent_version: profile.consentVersion,
      consented_at: profile.consentedAt,
      adult_confirmed: true,
      last_active_at: profile.lastActiveAt,
    });
    if (error) throw error;
  },
  async deleteProfile(phoneKey: string) {
    const { error } = await admin
      .from('whatsapp_profiles')
      .delete()
      .eq('phone_key', phoneKey);
    if (error) throw error;
  },
  async matchingEvents(cityId: string, topics: string[] | null, limit: number) {
    const { data, error } = await admin.rpc('whatsapp_matching_events', {
      p_city_id: cityId,
      p_topics: topics,
      p_limit: limit,
    });
    if (error) throw error;
    return (data ?? []) as EventRow[];
  },
  send,
  log,
};

/** Constant-time string comparison for the verify token. */
function sameText(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let difference = 0;
  for (let i = 0; i < x.length; i++) difference |= x[i] ^ y[i];
  return difference === 0;
}

const MAX_BODY_BYTES = 256 * 1024;

Deno.serve(async (req) => {
  if (!configured) {
    return new Response('unavailable', { status: 503 });
  }

  // Meta's one-time subscription check: echo the challenge only when the
  // verify token matches the one entered in the Meta app dashboard.
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    const ok =
      params.get('hub.mode') === 'subscribe' &&
      sameText(params.get('hub.verify_token') ?? '', env.WHATSAPP_VERIFY_TOKEN);
    const challenge = params.get('hub.challenge') ?? '';
    if (!ok || !/^[\w-]{1,128}$/.test(challenge))
      return new Response('forbidden', { status: 403 });
    return new Response(challenge, {
      status: 200,
      headers: { 'content-type': 'text/plain' },
    });
  }

  if (req.method !== 'POST')
    return new Response('method not allowed', { status: 405 });

  const length = Number(req.headers.get('content-length') ?? '0');
  if (length > MAX_BODY_BYTES)
    return new Response('too large', { status: 413 });
  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_BYTES)
    return new Response('too large', { status: 413 });

  try {
    const status = await handleWebhook(
      rawBody,
      req.headers.get('x-hub-signature-256'),
      deps,
    );
    return new Response(null, { status });
  } catch {
    log({ code: 'unexpected' });
    return new Response(null, { status: 500 });
  }
});
