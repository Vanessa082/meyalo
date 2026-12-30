# What Meyalo needs to work (updated 30 December 2026)

One checklist, in the order to do it. Each step says **who** does it, **where**, and how to know it is **done**. Links to every dashboard and guide are in [Resources](#resources) at the end.

Target: a working product to show in the Technovation Accelerator application (registration closes 26 February 2027).

## At a glance

- **Live now:** the website, https://meyalo.expo.app. It shows no events yet.
- **Ready but not live:** the Android test build (shared by link, testers only; link in the status table) and the WhatsApp assistant (code tested, not deployed).
- **Your next three actions**, in this order:
  1. Make yourself curator and **publish 20 to 30 real events** (steps 6 and 7). The website becomes useful the moment they exist.
  2. **Buy a domain and set up an email provider** (steps 1 to 4), so sign-in codes reach people reliably.
  3. **Open a Google Play developer account** and start collecting 12 tester emails (step 12).

## Status today

| Part | State | How it was checked |
|---|---|---|
| Website | **Live** at https://meyalo.expo.app (deployment `rh8vv38rzm`): every page answers with and without a trailing slash, page titles and descriptions set | HTTP 200 on every public page, 30 December |
| Code | `main` and `phase-1-2-foundation` pushed, same files (`d941c5f`) | `git push` output |
| Checks | Typecheck, lint, 547 unit tests, web build pass; database tests (210) and access-rule tests pass locally | Run on 30 December |
| Database (hosted Supabase) | Schema up to migration 015 (016, for WhatsApp, not applied); **0 published events** | Read-only calls with the public key |
| Supabase plan | **Free** (pauses after a week without use) | Dashboard header |
| Sign-in emails | **Blocked**: Supabase's built-in sender cannot use the 6-digit code template | Dashboard: "Set up custom SMTP to edit templates" |
| Server functions | `delete-account`, `translate-event`, `whatsapp-webhook` **not deployed** | 404 |
| Android | **Test build ready** (`.apk`, 30 December): [install page](https://expo.dev/accounts/meyalo237/projects/meyalo/builds/d300e4fc-ae1f-4bda-a83e-742ff23b1249), testers only; no Play account yet | EAS build output |
| iOS | Not started | — |

## Steps

### 1. Domain (you)
- Where: [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/), [Porkbun](https://porkbun.com) or [Namecheap](https://www.namecheap.com).
- Buy a domain. Free on 30 December (RDAP lookup, confirm at the registrar): `meyalo.app` (recommended), `getmeyalo.com`, `meyaloapp.com`. `meyalo.com` is taken.
- Check the renewal price; decline paid add-ons; turn on two-factor login.
- **Done when** the domain shows in your registrar account.

### 2. Email provider (you)
- Sign up with [Resend](https://resend.com) or [Brevo](https://www.brevo.com) and add the domain.
- Copy the DNS records it shows (SPF, DKIM, often DMARC and MX) into the registrar's DNS page.
- **Done when** the provider says the domain is verified.

### 3. Supabase SMTP (you, in the dashboard)
- Where: [your Supabase project](https://supabase.com/dashboard/project/pbacgjztfmzzgjqrkafv). Guide: [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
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
- The values are now in the EAS environments, and `.github/workflows/deploy-website.yml` rebuilds daily once `EXPO_TOKEN` is set (see "Configuration you do").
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
1. [Google Play Console](https://play.google.com/console) developer account (one-time fee, identity check).
2. App `com.meyalo.app`: listing, data safety form (must match the privacy policy), deletion URL `https://meyalo.expo.app/delete-account`.
3. `eas build --profile production --platform android`, then `eas submit --platform android --latest` to internal testing.
4. Closed test: **at least 12 testers for 14 days in a row** (new personal accounts; [Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)). Collect tester emails now.
- Before the store: share the test build's link with a few trusted people ([how internal distribution works](https://docs.expo.dev/build/internal-distribution/)). Every new build has a new link; it uses the real database.
5. Apply for production; Google reviews.
- Realistic: account this week → public in early to mid February.

### 13. iOS (after Android)
[Apple Developer Program](https://developer.apple.com/programs/) (yearly), App ID `com.meyalo.app` with Sign in with Apple, test on a real iPhone, `eas build` / `eas submit`, TestFlight, review.

### 14. After launch
- Trailing slashes: fixed and live (30 December). EAS Hosting serves `/x` from `x.html` and `/x/` from `x/index.html` only, so `pnpm build:web` now runs `scripts/url-aliases.mjs`, which copies each page to the other form; every public page carries one canonical address (`src/components/website/page-head.tsx`), matching the sitemap. Expo's `/_sitemap` debug page is switched off (`app.config.ts`). Nothing for you to configure: the daily rebuild uses `pnpm build:web`.
- Page scrolling: the home page scrolls inside a box, not the document. Not fixable with CSS alone, because React Navigation positions every screen absolutely; it needs the website pages moved outside the app's navigators. Low SEO impact (the text is in the static HTML), mainly a mobile-browser comfort issue. Open.
- Page titles: fixed and live (30 December). `/privacy`, `/terms`, `/how-we-verify`, `/delete-account` and `/submit/` now have a title, a meta description (the page's own opening text, at most 160 characters) and Open Graph title and description (`src/components/website/page-head.tsx`). The static HTML is in English, the default language.
- `.well-known` files for app links, error monitoring, daily rebuild job, Google sign-in.
- WhatsApp Channel for the weekly post (console → Weekly post; copy by hand, Channels have no API).
- WhatsApp assistant: built and tested, not deployed. Setup steps: `docs/whatsapp-assistant-setup.md`.

## Configuration you do, and where

Everything below is typed by you. Claude never handles these values.

| What | Where | Value | Status (30 Dec) |
|---|---|---|---|
| Domain + DNS records for email | Your registrar's DNS page | Records shown by the email provider | To do |
| SMTP host, port, user, password, sender | Supabase → Authentication → Emails → SMTP Settings | From the email provider; sender `no-reply@<domain>` | To do |
| Sign-in template | Supabase → Authentication → Emails → Templates (Magic link or OTP, Confirm sign up) | `supabase/templates/sign-in-code.html` | Blocked until SMTP |
| OTP length | Supabase → Authentication → Sign In / Providers → Email | 6 | To check |
| Site URL, redirect URLs | Supabase → Authentication → URL Configuration | `https://meyalo.expo.app`; `https://meyalo.expo.app/**`, `meyalo://**` | To do |
| Curator role | Supabase → SQL Editor | `insert into public.user_roles ...` (step 6) | To do |
| Exposed schemas, pg_cron, MFA, plan | Supabase → Data API, Extensions, Organisation, Billing | Step 8 | To do |
| Supabase values for **preview** builds | Terminal: `npx --registry=https://registry.npmjs.org eas-cli env:set --name EXPO_PUBLIC_SUPABASE_URL --value <url> --environment preview --visibility plaintext`, same for `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Same as in your `.env` (public by design) | **Done** (set by you, 30 Dec; publishable key) |
| Site address, privacy, terms URLs | EAS environment variables (production and preview) | `https://meyalo.expo.app`, `/privacy`, `/terms` | **Done** (set by Claude, not secret) |
| `EXPO_TOKEN` for the daily rebuild | [Expo access tokens](https://expo.dev/settings/access-tokens) → create a token; then [GitHub Actions secrets](https://github.com/Vanessa082/meyalo/settings/secrets/actions) (sign in first) → New secret `EXPO_TOKEN` | The token | To do. Until it exists, the 04:00 UTC run on `main` fails (Claude cannot see GitHub secrets from here) |
| Branch for the daily rebuild | GitHub: merge `phase-1-2-foundation` into `main` (scheduled runs use `main` only) | — | **Done** (merged and pushed, `d941c5f`) |
| Public WhatsApp number (optional) | EAS env `EXPO_PUBLIC_CONTACT_WHATSAPP` | A WhatsApp Business number, international form | Optional |
| Supabase CLI login, function deploy | Terminal (step 10) | Your Supabase login | To do |
| Google Play account, service account key | play.google.com/console; EAS asks for the key at first submit | — | To do |
| WhatsApp assistant: Meta app, 8 function secrets, webhook URL | Meta developer dashboard and `supabase secrets set` | Full list in `docs/whatsapp-assistant-setup.md` | To do (code built and tested, not deployed) |

## What the repository now automates

- **Daily website rebuild**: `.github/workflows/deploy-website.yml` runs at 04:00 UTC (05:00 in Cameroon) and on demand from the Actions tab. It installs exactly the locked dependencies, runs typecheck, lint and tests, pulls the public production values from EAS, builds and deploys. It stops before deploying if any check fails. Actions are pinned to commits. It needs `EXPO_TOKEN` and runs on schedule only from `main`.
- **Test builds for Android phones**: the `preview` profile in `eas.json` builds an installable `.apk` (store builds stay `.aab`): `npx --registry=https://registry.npmjs.org eas-cli build --profile preview --platform android`. The install link appears at the end and on the [Expo project page](https://expo.dev/accounts/meyalo237/projects/meyalo).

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

## Resources

| What | Link |
|---|---|
| Supabase project (database, auth, SMTP, SQL editor) | https://supabase.com/dashboard/project/pbacgjztfmzzgjqrkafv |
| Supabase custom SMTP guide | https://supabase.com/docs/guides/auth/auth-smtp |
| Expo project (builds, hosting, environment variables) | https://expo.dev/accounts/meyalo237/projects/meyalo |
| Expo access tokens (for `EXPO_TOKEN`) | https://expo.dev/settings/access-tokens |
| Test builds shared by link | https://docs.expo.dev/build/internal-distribution/ |
| Submitting to Google Play with EAS | https://docs.expo.dev/submit/android/ |
| GitHub secrets for the daily rebuild (sign in first) | https://github.com/Vanessa082/meyalo/settings/secrets/actions |
| Google Play Console | https://play.google.com/console |
| Google's 12-tester rule for new accounts | https://support.google.com/googleplay/android-developer/answer/14151465 |
| Email providers | https://resend.com · https://www.brevo.com |
| Domain registrars | https://www.cloudflare.com/products/registrar/ · https://porkbun.com · https://www.namecheap.com |
| Meta (WhatsApp assistant) | https://business.facebook.com · https://developers.facebook.com/apps |
| Apple Developer Program | https://developer.apple.com/programs/ |
| Technovation | https://technovation.org |
| Repository guides | `docs/deploy.md`, `docs/configuration.md`, `docs/environment.md`, `docs/whatsapp-assistant-setup.md` |

All links checked on 30 December 2026 (Namecheap blocks automated checks; the GitHub settings page needs you signed in).
