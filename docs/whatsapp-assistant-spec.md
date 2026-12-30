# WhatsApp event assistant: specification (draft, 30 December 2026)

Status: **agreed with the owner on 30 December 2026** (decisions in section 12). Builds on `docs/whatsapp-assistant-research.md` (Meta rules, pricing, Law 2024/017) and `docs/consent-cameroon.md`. Not legal advice.

## 1. Problem

Young people in Cameroon hear about trainings, job fairs and scholarships through forwarded WhatsApp messages they cannot check (site copy, `src/i18n/messages/en.json`, `site.flyerBody`). Meyalo already checks events, but a person has to open the website or install the app to find them. Many people live in WhatsApp and will not install another app. Evidence: product assumption, not measured yet (see Assumptions).

## 2. Actors

- **Person**: anyone who messages Meyalo's WhatsApp Business number.
- **Meta WhatsApp Cloud API**: delivers messages to our webhook, sends our replies.
- **Webhook**: a Supabase Edge Function, `whatsapp-webhook` (new).
- **Database**: hosted Supabase; reads `public.events_public` (published, checked events only, `011_event_images.sql`); stores the WhatsApp profile.
- **Owner/curator**: answers people who ask for a human.

## 3. Desired behaviour

A person messages Meyalo on WhatsApp, picks French or English, confirms they are 18 or over, agrees to a short notice, then picks a city and up to three topics with buttons and lists. From then on, "events" (or the menu button) returns up to five upcoming, checked Meyalo events that match, each with a link to its page. Replies are automatic, menu-driven, with no AI. HUMAN reaches a person. STOP deletes everything at once. Nothing is stored before consent, and a profile is deleted after 90 days without a message.

## 4. Functional requirements

Webhook
- **FR1** `GET` with `hub.mode=subscribe` and the right `hub.verify_token` answers `hub.challenge` with 200; any other `GET` answers 403.
- **FR2** Every `POST` is checked against `X-Hub-Signature-256`: HMAC-SHA256 of the raw body with the App Secret, compared in constant time. A missing or wrong signature answers 401 and nothing else happens.
- **FR3** Each inbound message id is handled at most once: a repeat delivery (Meta retries for up to 36 hours) sends no second reply.
- **FR4** Status callbacks (sent, delivered, read) and anything that is not an inbound message are acknowledged with 200 and ignored.

Onboarding (nothing stored until consent)
- **FR5** A first message from an unknown person gets a language choice (Français / English buttons).
- **FR6** After the language: the notice (research doc, "Consent wording", per language) and two buttons: "I am 18 or over, I agree" / "No".
- **FR7** "No", or any sign of being under 18, ends with a polite message and the website link; nothing is stored.
- **FR8** Agreement creates the profile: phone key, language, consent notice version, consent time, adult confirmed.
- **FR9** Then city: a list with Douala, Yaoundé, Buea, Bamenda, Online only, and "Another city" (the launch cities in `src/config/discovery/cities.ts`).
- **FR10** Then up to three topics from Meyalo's 13 topic ids (`src/config/discovery/topics.ts`), one list at a time, with "Done" after the first.

Using it
- **FR11** "events" / "événements" / the menu button returns up to 5 upcoming events from `events_public` that start after now, in the person's city or online, sharing at least one of their topics, soonest first: title, local date and time (`Africa/Douala`), city or "Online", and `https://meyalo.expo.app/event/<id>`.
- **FR12** With no match: say so, then offer "All upcoming in my city" and "Change my topics".
- **FR13** Commands, in both languages, any case: `MENU`, `PROFILE`/`PROFIL` (shows exactly what is stored), `CHANGE`/`MODIFIER` (redo city and topics), `HUMAN`/`HUMAIN`, `HELP`/`AIDE`, `STOP`/`ARRET`/`ARRÊT`.
- **FR14** `STOP` deletes the profile immediately and confirms. Before consent it confirms that nothing was stored.
- **FR15** `HUMAN` replies with how to reach a person (owner decision, Q3) and never leaves the person without an answer.
- **FR16** Anything not understood (free text, voice, image, sticker) gets the menu. The content is never stored.
- **FR17** Every message updates the profile's last-active time. Profiles inactive for 90 days are deleted by the daily retention job (`apply_retention`, `014_retention.sql`).
- **FR18** Replies are only ever sent in answer to an inbound message (inside the 24-hour window). No business-initiated messages, no templates.

## 5. Non-functional requirements

- **Security.** Secrets only as Supabase function secrets: `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_PHONE_KEY`. The function runs with `verify_jwt = false`, so the signature check (FR2) is the only gate and fails closed.
- **Data minimisation.** The phone number is stored only as a keyed hash (HMAC-SHA256 with `WHATSAPP_PHONE_KEY`); replies go to the number in the inbound message. No message text, no history. The dedupe record keeps a hash of the message id for 7 days.
- **Access.** The new tables are closed to `anon` and `authenticated` (RLS on, no policies); only the function's service role reaches them. Curators see nothing.
- **Logging.** Never log phone numbers, message text or tokens; log only outcome codes and counts.
- **Cost.** Each interaction is 1 to 3 replies. Meta's free tier is 1,000 service messages a month per number (from 1 October 2026), then charged (research doc §2).
- **Testability.** Logic in plain TypeScript modules tested with `node --test`, with `index.ts` only wiring Deno to Supabase, as `supabase/functions/delete-account/` already does.

## 6. Constraints

- No LLM in this version (Meta terms §4.7; Law 2024/017 art. 44 on automated decisions).
- Adults only (art. 9(3)).
- Launch only after: the core app has real published events, a lawyer has read the notice, and the privacy page (FR and EN) describes the assistant.
- Needs the owner's Meta Business portfolio, Cloud API app and a new phone number not already on WhatsApp.
- Faith topics are excluded (religious data is sensitive, art. 5 and 48). Meyalo's topic list has none today.

## 7. Assumptions

- ASSUMPTION: people will use a menu bot for events. Verify with a pilot of friends before any public launch.
- ASSUMPTION: Meta treats this as a business service, not an "AI Provider". Re-read §4.7 on the day of launch.
- ASSUMPTION: interactive list and button messages are available for Cloud API numbers in Cameroon. Verify in the Cloud API docs and with a test number.
- ASSUMPTION: the data protection Authority is not yet operating. A lawyer confirms how to document good faith.

## 8. Acceptance criteria

1. Given a `POST` with a wrong or missing signature, when it reaches the webhook, then it answers 401 and no reply is sent and nothing is written.
2. Given the same inbound message delivered twice, when both are processed, then exactly one reply is sent.
3. Given an unknown number, when it sends "hi", then it gets the language buttons and no profile exists.
4. Given a person who taps "No" at the age and consent step, then they get the goodbye message and no profile exists.
5. Given a person who agrees, picks Douala and "careers", when they send "events", then they get at most 5 published upcoming events in Douala or online tagged careers, soonest first, each with its meyalo.expo.app link.
6. Given a profile, when the person sends STOP, then the profile row is gone and they get a confirmation in their language.
7. Given a profile last active 91 days ago, when the retention job runs, then the profile is gone.
8. Given any message, when it is handled, then the function's logs contain no phone number and no message text.

## 9. Edge cases and failures

| Case | What happens / what the person sees |
|---|---|
| Voice note, image, sticker, location | The menu (FR16); nothing stored |
| STOP before consent | "Nothing was stored." |
| Database down | 500 to Meta so it retries; no partial profile (one transaction). The person sees no reply until it recovers |
| Send to Meta fails | Outcome code logged, no retry loop; the person may see no reply |
| Event unpublished after the list was sent | Its link shows the site's not-found page |
| Number changes | A new key: a new, empty profile |
| More than 5 matches | The 5 soonest, and a link to `https://meyalo.expo.app/events/` |
| Person types a city instead of choosing | The city list again |

## 10. Out of scope (this version)

AI or LLM replies; business-initiated messages, weekly digests, templates; automating the WhatsApp Channel (no API); groups; payments; storing chat history; a console inbox for human replies; reminders; plans with friends inside WhatsApp; any language other than French and English.

## 11. Open questions for the owner

| # | Question | Recommendation |
|---|---|---|
| Q1 | Privacy: keep "Your goals stay on your phone" for the app and present the assistant as a separate opt-in that stores a small profile? | Yes (research doc, option 1) |
| Q2 | Store the phone number, or only a keyed hash of it? | Only the hash: enough to answer, nothing usable if the database leaks. It rules out business-initiated messages, which are out of scope anyway |
| Q3 | Who answers HUMAN, and how? A Cloud API number cannot also be used in the WhatsApp app | Reply with the public contact number (`EXPO_PUBLIC_CONTACT_WHATSAPP`) and email; add an inbox later |
| Q4 | How many events per reply? | 5 |
| Q5 | Inactivity deletion period? | 90 days |
| Q6 | Build now (against a Meta test number) or only after events and the lawyer? | Build and test now against Meta's test number; launch only after events, lawyer and privacy page |

## 12. Decisions (owner, 30 December 2026)

- Q1: separate opt-in; the app keeps "Your goals stay on your phone"; the privacy page describes the assistant (FR and EN) before launch.
- Q2: the phone number is stored only as a keyed hash.
- Q3: HUMAN replies with the public contact number and an email.
- Q4 and Q5: 5 events per reply; deletion after 90 days without a message (recommended defaults, not changed).
- Q6: build and test now against Meta's test number; launch only after real events, the lawyer's review and the privacy page.

## 13. Implementation

- Code: `supabase/functions/whatsapp-webhook/`; tests: `src/services/whatsapp-*.test.ts`; database: `supabase/migrations/016_whatsapp_assistant.sql`, `supabase/tests/13_whatsapp.test.sql`.
- Configuration and launch steps: `docs/whatsapp-assistant-setup.md`.
