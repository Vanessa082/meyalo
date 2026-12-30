import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  hmacHex,
  verifySignature,
} from '../../supabase/functions/whatsapp-webhook/signature.ts';

const SECRET = 'test-app-secret';
const BODY = '{"object":"whatsapp_business_account","entry":[]}';

/** What Meta sends: sha256= and the HMAC of the raw body with the App Secret. */
function header(body: string, secret = SECRET): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

describe('webhook signature', () => {
  it('accepts the signature Meta computes for the raw body', async () => {
    assert.equal(await verifySignature(BODY, header(BODY), SECRET), true);
  });

  it('refuses a body changed after signing', async () => {
    assert.equal(
      await verifySignature(`${BODY} `, header(BODY), SECRET),
      false,
    );
  });

  it('refuses a signature made with another secret', async () => {
    assert.equal(
      await verifySignature(BODY, header(BODY, 'other'), SECRET),
      false,
    );
  });

  it('refuses a missing, empty or malformed header', async () => {
    for (const bad of [null, '', 'sha256=', 'md5=abc', 'sha256=zz', 'abc']) {
      assert.equal(
        await verifySignature(BODY, bad, SECRET),
        false,
        String(bad),
      );
    }
  });

  it('refuses everything when the secret is missing', async () => {
    assert.equal(await verifySignature(BODY, header(BODY, ''), ''), false);
  });

  it('accepts upper-case hex, as some proxies rewrite it', async () => {
    assert.equal(
      await verifySignature(
        BODY,
        header(BODY).toUpperCase().replace('SHA256=', 'sha256='),
        SECRET,
      ),
      true,
    );
  });
});

describe('keyed hash', () => {
  it('matches Node HMAC-SHA256 and is 64 lower-case hex characters', async () => {
    const expected = createHmac('sha256', 'k')
      .update('237600000000')
      .digest('hex');
    assert.equal(await hmacHex('k', '237600000000'), expected);
    assert.match(expected, /^[0-9a-f]{64}$/);
  });
});
