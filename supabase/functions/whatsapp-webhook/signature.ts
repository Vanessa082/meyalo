// Webhook signature and keyed hashes (docs/whatsapp-assistant-spec.md, FR2
// and "Data minimisation"). WebCrypto only, so the same code runs in Deno
// (Supabase Edge Functions) and in Node (tests).

const encoder = new TextEncoder();

async function hmac(secret: string, value: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(value)),
  );
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** HMAC-SHA256 as 64 lower-case hex characters. Used to store a phone number
 *  or a message id without keeping it: same input, same key, same output, but
 *  it cannot be turned back without the secret. */
export async function hmacHex(secret: string, value: string): Promise<string> {
  return toHex(await hmac(secret, value));
}

/** Compares in constant time, so the time taken leaks nothing about how many
 *  characters of a guessed signature were right. */
function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

function fromHex(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) return null;
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Whether `header` (X-Hub-Signature-256) is Meta's signature of `rawBody`:
 * "sha256=" followed by the HMAC-SHA256 of the exact bytes received, keyed
 * with the app secret. The raw body must be checked before it is parsed,
 * because parsing and re-serialising can change it. Fails closed: any
 * missing piece is false.
 */
export async function verifySignature(
  rawBody: string,
  header: string | null,
  appSecret: string,
): Promise<boolean> {
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  const given = fromHex(header.slice('sha256='.length));
  if (!given) return false;
  return sameBytes(given, await hmac(appSecret, rawBody));
}
