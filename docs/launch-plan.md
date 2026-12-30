# What Meyalo needs to work (updated 30 December 2026)

One checklist, in the order to do it. Each step says **who** does it, **where**, and how to know it is **done**. Details behind each step are in `docs/deploy.md` and `docs/configuration.md`.

Target: a working product to show in the Technovation Accelerator application (registration closes 26 February 2027).

## Status today

| Part | State | How it was checked |
|---|---|---|
| Website | **Live** at https://meyalo.expo.app (production deployment `d8ua7q07ug`) | HTTP 200 on `/`, `/events/`, `/privacy`, `/delete-account` |
| Code | Commit `ea1c98b` pushed to `phase-1-2-foundation` | `git log`, `git push` output |
| Checks | Typecheck, lint, 482 unit tests, web build pass | Run on 30 December. Not run: `supabase test db`, `pnpm test:rls` (need local Docker) |
| Database (hosted Supabase) | Schema up to migration 015; **0 published events**; 13 topics | Read-only calls with the public key |
| Supabase plan | **Free** (pauses after a week without use) | Dashboard header |
| Sign-in emails | **Blocked**: Supabase's built-in sender cannot use the 6-digit code template | Dashboard: "Set up custom SMTP to edit templates" |
| Server functions | `delete-account` and `translate-event` **not deployed** | Both return 404 |
| Android / iOS | Not built, no store accounts | — |

## Steps

### 1. Domain (you)
- Buy a domain. Free on 30 December (RDAP lookup, confirm at the registrar): `meyalo.app` (recommended), `getmeyalo.com`, `meyaloapp.com`. `meyalo.com` is taken.
- Registrar: Cloudflare Registrar, Porkbun or Namecheap. Check the renewal price; decline paid add-ons; turn on two-factor login.
- **Done when** the domain shows in your registrar account.

### 2. Email provider (you)
- Sign up with Resend or Brevo and add the domain.
- Copy the DNS records it shows (SPF, DKIM, often DMARC and MX) into the registrar's DNS page.
- **Done when** the provider says the domain is verified.

### 3. Supabase SMTP (you, in the dashboard)
- Authentication → Emails → SMTP Settings: the provider's host, port, user and password (typed by you; never stored in the repo), sender `no-reply@<your domain>`, sender name `Meyalo`.
- **Done when** the Templates tab no longer says "Set up custom SMTP to edit templates".

### 4. Sign-in email template (you)
- The app signs in only with a 6-digit code (`src/services/account.ts`), never a link (`detectSessionInUrl: false` in `src/lib/supabase.ts`).
- Authentication → Emails → Templates: paste `supabase/templates/sign-in-code.html` into **Magic link or OTP** and **Confirm sign up**. Subject: `Your Meyalo code / Votre code Meyalo`.
- Authentication → Sign In / Providers → Email: OTP length **6**.
- Why here and not an environment variable: `EXPO_PUBLIC_*` values configure the app. Emails are sent by Supabase's auth server, which has its own settings. `supabase/config.toml` holds the same template, but only for the local stack.
- **Done when** signing in on https://meyalo.expo.app/sign-in sends you a 6-digit code.

### 5. Auth addresses (you)
- Authentication → URL Configuration. Site URL `https://meyalo.expo.app`. Redirect URLs `https://meyalo.expo.app/**` and `meyalo://**` (the phone app's scheme, `app.config.ts`).

### 6. Become curator (you)
- Sign in once on the website so your user exists (or Authentication → Users → Add user).
- Copy your user UID, then in the SQL Editor: `insert into public.user_roles (user_id, role) values ('<uid>', 'admin');` (`admin` is the only role the database accepts).
- **Done when** https://meyalo.expo.app/console/ opens for you.

### 7. Publish real events (you, in the console)
- 20 to 30 upcoming, checked events across Douala, Yaoundé, other cities and Online. Each with its source, so the "checked" badge is honest.
- Then rebuild and redeploy the website (step 9): event pages and the home list are built at deploy time.
- **Done when** the home page shows events instead of "no events yet".

### 8. Supabase safety settings (you)
- Integrations → Data API (or API settings): remove `graphql_public` from exposed schemas.
- Database → Extensions: `pg_cron` on. SQL check: `select jobname, schedule from cron.job;` shows `meyalo-retention`.
- Anonymous sign-ins stay off (already off).
- Organisation settings: require MFA for members.
- Billing: move to **Pro** before sharing the link widely.

### 9. Redeploy the website (Claude can run it with your OK)
```bash
EXPO_PUBLIC_APP_BASE_URL=https://meyalo.expo.app EXPO_PUBLIC_PRIVACY_POLICY_URL=https://meyalo.expo.app/privacy EXPO_PUBLIC_TERMS_URL=https://meyalo.expo.app/terms pnpm build:web
```
```bash
npx --registry=https://registry.npmjs.org eas-cli deploy --prod
```
- `--registry` is needed only on this computer: the global npm settings point at another registry whose login has expired.
- Later: store these values as EAS environment variables (`docs/deploy.md` section 2) and rebuild daily with a scheduled job, so new events get link previews.
- Optional value: `EXPO_PUBLIC_CONTACT_WHATSAPP` (shown publicly; use a WhatsApp Business number, not a personal one).

### 10. Server functions (you run the login; Claude can guide)
```bash
pnpm dlx supabase login
```
```bash
pnpm dlx supabase link --project-ref <your-project-ref>
```
```bash
pnpm dlx supabase functions deploy delete-account
```
- Google Play requires working account deletion. `translate-event` waits for a Google Translate key.

### 11. Legal pages (you, with a lawyer for the law questions)
- `src/content/legal/privacy.ts` (15 open marks) and `delete-account.ts` (4): operator name and address, hosting location, retention periods, the email provider's name, what auth logs keep, Law 2010/012 and Law 2024/017 points.
- Both stores reject a privacy policy with placeholders.

### 12. Android (you create accounts; Claude builds)
1. Google Play developer account (one-time fee, identity check).
2. App `com.meyalo.app`: listing, data safety form (must match the privacy policy), deletion URL `https://meyalo.expo.app/delete-account`.
3. `eas build --profile production --platform android`, then `eas submit --platform android --latest` to internal testing.
4. Closed test: **at least 12 testers for 14 days in a row** (new personal accounts). Collect tester emails now.
5. Apply for production; Google reviews.
- Realistic: account this week → public in early to mid February.

### 13. iOS (after Android)
Apple Developer Program (yearly), App ID `com.meyalo.app` with Sign in with Apple, test on a real iPhone, `eas build` / `eas submit`, TestFlight, review.

### 14. After launch
- `/events` and `/submit` without the trailing slash return 404 on EAS Hosting (checked): add redirects or accept.
- `.well-known` files for app links, error monitoring, daily rebuild job, Google sign-in.
- WhatsApp Channel for the weekly post (console → Weekly post; copy by hand, Channels have no API).
- WhatsApp assistant (phase 2): see `docs/whatsapp-assistant-research.md`.

## Your decisions

| # | Decision | Recommendation |
|---|---|---|
| D1 | Domain | `meyalo.app`, or `getmeyalo.com` for a `.com` |
| D2 | Email provider | Resend or Brevo; check current free limits on their pricing pages |
| D3 | Supabase plan | Pro before sharing widely |
| D4 | Play account type | Personal, unless Meyalo is a registered company (organisation accounts need a D-U-N-S number) |
| D5 | iOS timing | After Android and web |
| D6 | 12+ testers | Friends, Technovation peers, community; collect emails now |

## Security rules for all of this

- Only the Supabase URL and the anon key go in `EXPO_PUBLIC_*` values: they ship to every user.
- SMTP passwords, service-role keys and provider keys are typed by you into dashboards, never put in the repo or in public variables.
- `.env` is gitignored (checked).
