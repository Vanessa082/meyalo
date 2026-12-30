# WhatsApp assistant: configuration (updated 30 December 2026)

What the WhatsApp assistant needs before it can answer a real message. The code is described in
`docs/whatsapp-assistant-spec.md`. The reasons behind it are in `docs/whatsapp-assistant-research.md`.

Status: **built and tested locally; not deployed, not launched.** Launch waits for three things:
real published events, a lawyer's review of the notice text, and the privacy page update.

## How it works

```
Person on WhatsApp ──► Meta ──► POST https://<project-ref>.supabase.co/functions/v1/whatsapp-webhook
                                   │ 1. checks Meta's signature (X-Hub-Signature-256) → 401 if wrong
                                   │ 2. drops duplicates (whatsapp_seen_messages)
                                   │ 3. loads the profile by a keyed hash of the number (whatsapp_profiles)
                                   │ 4. decides the reply (conversation.ts, pure, tested)
                                   │ 5. reads matching events (whatsapp_matching_events, published + checked only)
                                   └──► Meta Cloud API /messages ──► Person
```

Files:
- `supabase/functions/whatsapp-webhook/`: `signature.ts`, `parse.ts`, `catalog.ts`, `copy.ts`, `conversation.ts`, `format.ts`, `handler.ts` (tested with Node) and `index.ts` (Deno wiring only).
- Tests: `src/services/whatsapp-*.test.ts` (56 tests).
- Database: `supabase/migrations/016_whatsapp_assistant.sql`, pgTAP `supabase/tests/13_whatsapp.test.sql`.
- `supabase/config.toml`: `[functions.whatsapp-webhook] verify_jwt = false` (Meta sends no Supabase token; the signature check replaces it).

## Already done (by Claude, in the repository)

| What | Where | State |
|---|---|---|
| Webhook code and tests | `supabase/functions/whatsapp-webhook/`, `src/services/whatsapp-*.test.ts` | Done, all tests pass. **Not committed** |
| Gateway setting | `supabase/config.toml` | Done. Applies on deploy |
| Database tables, matching function, retention | migration 016, pgTAP file 13 | Applied to the **local** database only; all 13 pgTAP files (210 tests) and the RLS tests pass |
| Local end-to-end run | `supabase functions serve` + a fake Meta server, 30 Dec | Handshake 200 / wrong token 403; unsigned 401; bad JSON 400; duplicate answered once; full consent → city → topic → events → profile → STOP flow; profile stored as a 64-character hash, deleted on STOP; no phone number in logs; missing secret → 503 |
| Landing page card | "WhatsApp assistant": shows "Coming soon" | Done, live |

Nothing has been deployed or set on the hosted Supabase project or on Meta.

## What you do, and where

Do these in order. You type every secret yourself. Never paste one into a chat, a file in git, or a screenshot.

| # | What | Where | Value | Status |
|---|---|---|---|---|
| 1 | Meta Business portfolio | business.facebook.com | Your business details | To do |
| 2 | A phone number not already on WhatsApp | A new SIM | It becomes the assistant's number | To do |
| 3 | Meta developer app with the WhatsApp product | developers.facebook.com → My Apps → Create app (type Business), add WhatsApp | — | To do |
| 4 | Business verification | Meta Business settings → Security centre | Business documents | To do (needed to go past test limits) |
| 5 | Apply migration 016 to hosted Supabase | Terminal, after review: `supabase db push` (see step 10 of `docs/launch-plan.md` for the login) | — | To do, **with your OK** |
| 6 | Function secrets | Terminal: `supabase secrets set --env-file <file>` from a local file that is never committed (see below) | The 8 values below | To do |
| 7 | Deploy the function | Terminal: `supabase functions deploy whatsapp-webhook` | — | To do, **with your OK** |
| 8 | Webhook URL and verify token | Meta app → WhatsApp → Configuration → Webhook → Edit | Callback URL `https://<project-ref>.supabase.co/functions/v1/whatsapp-webhook`; verify token = the same value as `WHATSAPP_VERIFY_TOKEN` | To do |
| 9 | Subscribe to messages | Same page → Webhook fields → `messages` → Subscribe | — | To do |
| 10 | Test with the test number | Meta app → WhatsApp → API Setup: add your own number as a test recipient, message the test number | — | To do |
| 11 | Notice text reviewed | A lawyer (Law 2024/017) | `supabase/functions/whatsapp-webhook/copy.ts`, `notice`. Change `NOTICE_VERSION` when the text changes | Launch gate |
| 12 | Privacy page mentions the assistant | `src/content/legal/privacy.ts` | What is stored, how long, STOP | Launch gate |
| 13 | Real events published | Console | At least a few per launch city | Launch gate |
| 14 | Site address after you buy a domain | `SITE` in `supabase/functions/whatsapp-webhook/copy.ts` (links in every reply), then redeploy the function | `https://<your-domain>` | When the domain exists |
| 15 | Landing page card | Remove `soon` on the assistant card in `src/components/website/web-home.tsx` | — | After launch |

The Meta dashboard names above (menus, buttons) are from the research notes. Meta's site could not be reached from the build machine to re-check them, so follow what the dashboard shows if it differs.

### The secrets

| Name | What it is | Where you get it |
|---|---|---|
| `WHATSAPP_APP_SECRET` | Checks that requests really come from Meta | Meta app → App settings → Basic → App secret |
| `WHATSAPP_VERIFY_TOKEN` | A password you invent, used once when Meta checks the URL | Generate: `openssl rand -hex 32` |
| `WHATSAPP_ACCESS_TOKEN` | Lets the function send messages | Meta Business settings → System users → generate a **permanent** token with `whatsapp_business_messaging` (the API Setup token expires in 24 hours) |
| `WHATSAPP_PHONE_NUMBER_ID` | Which number sends | Meta app → WhatsApp → API Setup → Phone number ID (an id, not the number) |
| `WHATSAPP_PHONE_KEY` | Key for the phone-number hash. **Never change it**: a new key makes every stored profile unreachable | Generate: `openssl rand -hex 32`, keep a copy in your password manager |
| `WHATSAPP_GRAPH_VERSION` | Meta API version, like `v23.0` | The version shown in Meta's API Setup code sample. The function refuses to start without it, so it is never guessed |
| `WHATSAPP_CONTACT_NUMBER` (optional) | Shown when someone types HUMAN | Your public contact number, e.g. `+237 6xx xx xx xx` |
| `WHATSAPP_CONTACT_EMAIL` (optional) | Shown when someone types HUMAN | Public contact email |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase to every function; you do not set them.

To set them without leaving secrets in your shell history:
1. Create `supabase/functions/whatsapp-webhook/.env` (ignored by git through the `.env` rule; check with `git check-ignore -v supabase/functions/whatsapp-webhook/.env`).
2. Put one `NAME=value` per line.
3. Run `supabase secrets set --env-file supabase/functions/whatsapp-webhook/.env --project-ref <project-ref>`.
4. Check the names (never the values) with `supabase secrets list --project-ref <project-ref>`.

If any required secret is missing, the function answers 503 to everything and logs which **names** are missing. It never half-works.

## Safety built in

- Unsigned or wrongly signed requests: 401, nothing read or stored.
- The phone number is never stored; only an HMAC hash keyed with `WHATSAPP_PHONE_KEY`.
- Logs contain outcome codes and counts only: no number, no message text, no error text.
- Nothing is stored before the person taps "I'm 18+, I agree".
- STOP deletes the profile at once. Retention deletes profiles after 90 days without a message and the duplicate records after 7 days.
- Only published, checked, upcoming events are ever sent.
- Every reply is checked against WhatsApp's size limits before sending. The limits in `format.ts` (`LIMITS`) were written from memory because Meta's docs could not be reached: **check them against Meta's "interactive messages" docs before launch.**

## Costs

Replies inside the 24-hour window after the person writes are service messages. From 1 October 2026 the first 1,000 a month are free (see the research notes). The assistant never starts a conversation, so it sends no paid template messages.

## Your command-line note

Your `~/.npmrc` points at an expired company registry, so `npx` and `pnpm dlx` fail with 401. Add `npm_config_registry=https://registry.npmjs.org` in front of each command, for example:

```bash
npm_config_registry=https://registry.npmjs.org pnpm dlx supabase functions deploy whatsapp-webhook --project-ref <project-ref>
```
