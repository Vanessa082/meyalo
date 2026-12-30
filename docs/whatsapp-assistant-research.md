# WhatsApp assistant: research notes

Research done on 30 December 2026 for a future Meyalo WhatsApp assistant: a
person messages Meyalo's WhatsApp Business number with a short profile (goals,
city, language) and gets matching published events back. **This is not legal
advice.** It builds on `docs/consent-cameroon.md` and does not repeat it.

Labels: **FACT** = read on the primary source on 30 December 2026.
**UNVERIFIED** = only secondary sources, or the primary page could not be read.
**INFERENCE** = my reasoning from the facts, not something a source states.

## Summary

- An assistant that only recommends Meyalo's own events is a business service,
  not an "AI Provider". Meta's ban targets AI as the *primary* product. Allowed,
  with Meta keeping the final say.
- Automated replies are allowed inside the 24-hour window **only** with a clear
  path to a human. Business-initiated messages need opt-in and approved templates.
- Pricing changed on **1 October 2026**: service replies are no longer free
  without limit. Each number gets 1,000 free service messages a month, then they
  are charged. Cameroon is priced in "Rest of Africa".
- There is no documented Meta API for WhatsApp Channels. Weekly posts stay manual.
- Cameroon's Law 2024/017 needs consent, a parent's consent under 18, prior
  authorisation of processing and of transfers abroad. Its compliance deadline
  passed on 23 June 2026. The Authority may not be working yet.
- **Recommendation:** build it only after the core app has real published events.
  Start with a menu-driven bot (no LLM), for adults only, storing the phone
  number, language, city and up to three topics, with a STOP command that deletes
  everything. Add an LLM later, if at all.

## 1. Meta's rule on AI chatbots

- **FACT.** The Meta Terms for WhatsApp Business Platform (the old "Business
  Solution Terms" URL now redirects here) were last modified on 23 September 2026.
  Section 4.7, "AI Providers", bars AI and machine-learning providers from using
  the platform to offer those technologies. Source:
  https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform
- **FACT.** The test is whether AI is the "primary (rather than incidental or
  ancillary) functionality". Meta decides this "in its sole discretion". (Same
  source.)
- **FACT.** Section 4.7 also forbids letting platform data, even anonymised,
  aggregated or derived, be used to build or train AI models. Fine-tuning a model
  for your exclusive use is allowed if no other model benefits. (Same source.)
- **FACT.** Meta prices general-purpose AI providers separately only in markets
  where the law forces Meta to allow them (Italy, Brazil, Türkiye listed). Those
  rates "do NOT apply" to other businesses. Source:
  https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers
- **FACT.** The WhatsApp Business Messaging Policy (last updated 1 January 2026)
  never mentions AI or chatbots. It says you may use automation inside the 24-hour
  window "but must also have available prompt, clear, and direct escalation
  paths" (in-chat human transfer, phone, email, web form and similar). It has no
  AI-disclosure rule. Source: https://whatsappbusiness.com/policy/
- **INFERENCE.** A Meyalo bot that only matches people to Meyalo's own listed
  events is a business service with AI at most "ancillary". It fits the rule. If
  an LLM is added, keep it narrow: no open-ended chat, no answering unrelated
  questions, or Meta could treat it as a general assistant.
- **Conditions to meet:** opt-in before any business-initiated message; a human
  escalation path (for Meyalo, an email address or "reply HUMAN"); approved
  templates outside the window. Disclosing that replies are automated is not
  required by Meta, but Law 2024/017 art. 21 and 44 point that way (see section 4).

## 2. Cloud API pricing now

- **FACT.** Since 1 July 2025 Meta charges per delivered message, by category
  (marketing, utility, authentication, service) and by the recipient's country
  calling code. Source: https://developers.facebook.com/docs/whatsapp/pricing
- **FACT.** Service messages (any non-template message, such as a reply inside
  the 24-hour window) were free from 1 November 2024. From **1 October 2026**
  "Each business phone number has one free tier of 1,000 delivered service
  messages per month". Meta charges from the 1,001st. Unused messages do not roll
  over. Without a payment method, service messages stop after the free tier.
  (Same source.)
- **FACT.** Utility templates sent in reply to a user inside the window were free
  from 1 July 2025 and became chargeable on 1 October 2026. (Same source.)
- **FACT.** Cameroon is one of the 40 markets in **"Rest of Africa"**. It was not
  among the 9 markets moved out of "Rest of" regions on 1 October 2026. (Same
  source.)
- **FACT.** A free entry point window (up to 7 days, no charge for most messages)
  opens only when a user arrives from a Click-to-WhatsApp ad. (Same source.)
- **UNVERIFIED (numbers).** I could not read the per-message rates: the rate
  cards are CSV/PDF/XLSX links whose targets did not come through. Read them at
  https://developers.facebook.com/docs/whatsapp/pricing or the interactive page
  https://business.whatsapp.com/products/platform-pricing#rates before budgeting.
  New USD rate cards are announced for 1 January 2027.
- **INFERENCE.** For a reply-only bot, 1,000 service messages a month is roughly
  200 to 300 conversations if each takes 3 to 5 replies. A weekly digest sent by
  Meyalo would be a paid marketing template per recipient.

## 3. Posting to WhatsApp Channels by API

- **UNVERIFIED (no official statement found).** Meta's Cloud API docs describe
  sending to individual users. I found no Channels endpoint in Meta's developer
  docs. Source: https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
- **FACT.** WhatsApp's help centre describes creating and running a channel in
  the app only. Source: https://faq.whatsapp.com/794229125227200
- **UNVERIFIED.** A Meta developer-forum answer (not marked as Meta staff) says
  "the WhatsApp Cloud API does not support sending messages to channels".
  Source: https://developers.facebook.com/community/threads/742260424389264/
- Third-party gateways that claim channel posting work by linking a phone like
  WhatsApp Web. They are not Meta products. Do not use them: they risk the number
  being banned.
- **Conclusion:** keep the weekly Channel post manual.

## 4. Cameroon Law No. 2024/017 of 23 December 2024

Read from the certified true copy of the Presidency text (prc.cm watermark),
hosted at https://www.digitalbusiness.africa/wp-content/uploads/2024/12/1055fa3c2251b4c4248fd301f584daaf.pdf
(a faithful scan; the official Journal officiel copy was not found online).
All points below are **FACT** from that scan, read on 30 December 2026.

| Topic | Rule | Article |
|---|---|---|
| Scope | Any processing of data of people resident or present in Cameroon, or by a controller established there | 2 |
| Consent definition | "Express, unambiguous, free and informed", by the person or their legal representative | 5 |
| Legal basis | Prior, free, informed, specific, unambiguous consent. Only exceptions: legal duty, public-interest mission, health. No contract or legitimate-interest basis | 9(1)–(2), 50 |
| Minors | Under 18, consent is valid only with a parent's or legal representative's | 9(3) |
| Minors' data | Must be adequate, relevant and limited to what the service needs | 18 |
| Parents | May object to processing of a minor's data collected without their consent | 40(3) |
| Purpose limitation | Specific, explicit, legitimate purposes; no incompatible later use | 11 |
| Accuracy | Correct or delete inaccurate data | 12 |
| Retention | No longer than needed. The period is set in the processing authorisation and in the Authority's security reference framework | 13, 28 |
| Information | At collection: identity, purposes, data, recipients, right to refuse, all rights, retention, any transfer abroad | 21 |
| Breaches | Tell the Authority and the people affected without delay | 22 |
| Erasure | Mechanisms for the "right to be forgotten"; erase without delay when asked | 23, 37, 38 |
| Access | Confirmation, a copy, purposes, recipients, origin | 39 |
| Objection | At any time; for prospecting, the data can no longer be used for it | 40 |
| Direct marketing | Passing data to third parties for prospecting needs prior consent | 41 |
| Portability | Free copy in a machine-readable format | 43 |
| Automated decisions | Right to object to decisions based only on automated processing, including profiling; right to a human, to give a view and to contest | 44 |
| Processors | Need a written contract and sufficient guarantees | 16, 26, 30 |
| Register | Keep a register of processing activities | 29 |
| Prior authorisation | All processing needs prior authorisation from the Authority; details by regulation | 19, 49 |
| Transfers abroad | Need the Authority's prior authorisation; it checks adequacy, agreements, binding rules or its standard clauses | 32 |
| Impact assessment | Required for high-risk processing | 33 |
| Authority | Independent public body; issues authorisations, handles complaints, lists adequate countries. Created and organised by presidential decree | 53 |
| Penalties | Unlawful transfer abroad: 3 to 10 years and 2 to 20 million CFA. Companies: 50 million to 1 billion CFA | 69, 71 |
| Timing | Controllers had 18 months from promulgation to comply, so by 23 June 2026 | 73 |

- **UNVERIFIED.** I found no decree organising the Authority. A commentator says
  it is neither created nor working. Source (secondary, undated):
  https://www.village-justice.com/articles/%EF%81%9Bcameroun%EF%81%9D-inexistence-autorite-protection-des-donnees-personnelles-les,53952.html
  If true, the authorisations in art. 19 and 32 cannot be obtained yet.
- **INFERENCE.** Profiling (art. 5) covers evaluating "preferences" by automated
  means. A matching bot profiles. Art. 44 applies if matches count as "decisions";
  showing events is low-impact, but tell people it is automated and offer a human.

## 5. Technical prerequisites

- **FACT.** Messaging limits are the number of unique users you can message
  *outside* a customer service window in a moving 24 hours: 250 for new business
  portfolios, then 2,000, 10,000, 100,000, unlimited. The limit is shared across
  the portfolio. Source: https://developers.facebook.com/docs/whatsapp/messaging-limits
- **FACT.** To reach 2,000: verify the business, or send 2,000 delivered
  high-quality messages outside windows in 30 days. (Same source.)
- **FACT.** New portfolios can register two phone numbers; 20 once verified or at
  the 2,000 limit. Source: https://developers.facebook.com/docs/whatsapp/cloud-api/phone-numbers
- **INFERENCE.** Business verification is not needed to start a reply-only bot
  (replies are inside the window, and 250 covers early broadcasts). It is needed
  before a large weekly digest.
- **FACT.** The number must be yours, have a country code, and receive an SMS or
  voice call. A number "already in use with WhatsApp cannot be registered unless
  [it is] deleted first". (Same phone-numbers source.)
- **FACT.** "Coexistence" (keeping the number on the WhatsApp Business app too)
  exists only through a Solution Partner or Tech Provider's Embedded Signup, with
  limits (no broadcast lists, no group sync). Source:
  https://developers.facebook.com/docs/whatsapp/embedded-signup/custom-flows/onboarding-business-app-users
- **Advice:** use a new SIM for the API number. Do not move the number people
  already know from the WhatsApp Business app.
- **FACT.** A display name is required at registration and may be reviewed
  (statuses such as `PENDING_REVIEW`, `APPROVED`, `DECLINED`). (Same
  phone-numbers source.)
- **FACT.** Webhooks: a public HTTPS endpoint; "Self-signed certificates are not
  supported". Verification is a GET with `hub.mode=subscribe`, `hub.challenge` and
  `hub.verify_token`; check the token and return the challenge. Event POSTs carry
  `X-Hub-Signature-256`, an HMAC-SHA256 of the raw body with the App Secret. Answer
  200 fast; Meta retries for up to 36 hours, so deduplicate. Source:
  https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- **FACT.** Opt-in is needed before contacting anyone, and the business chooses
  and proves the method. Outside the window only approved templates may be sent.
  Source: https://whatsappbusiness.com/policy/

**What a Supabase Edge Function could host (INFERENCE, not tested):** the webhook
(GET verify and POST events), signature checking, matching against published
events, and sending replies through the Graph API. It needs JWT verification
turned off for that function (Meta sends no Supabase token), so the HMAC check
becomes the only gate and must fail closed. Secrets (App Secret, access token,
verify token) go in Supabase secrets, never in the repo. Meta Business setup,
verification, number registration and template approval are manual dashboard
steps.

## Implications for Meyalo

**The privacy promise.** The site says "Your goals stay on your phone"
(`src/i18n/messages/en.json:658`). A WhatsApp profile lives on Meyalo's server
and passes through Meta. Both cannot be true at once. Options:
1. Keep the promise for the app and state plainly that the WhatsApp assistant is
   separate, opt-in, and stores a small profile on the server. Update the
   privacy page in both languages before launch. **Recommended.**
2. Make the bot stateless: the person sends their profile each time, nothing is
   stored. Simpler legally, worse to use.

**Minimum data.** WhatsApp phone number (unavoidable), language (FR/EN), city,
up to three topics chosen from Meyalo's fixed list, consent timestamp and wording
version, confirmed-adult flag. No free text stored. Exclude faith topics from the
WhatsApp profile: religious data is sensitive (art. 5, 48). No message history
beyond what is needed to answer.

**Retention.** Delete the profile after 90 days without a message, and at once on
STOP (art. 23, 38). Keep no message log, or at most 30 days for debugging. Check
these periods against the Authority's framework when it exists (art. 13, 28).

**Consent wording (draft, needs a lawyer):**
> EN: "Meyalo will store your city, language and chosen topics to send you
> matching events. Replies are automatic; type HUMAN to reach a person. Data is
> held by Meyalo (Supabase, EU) and passes through WhatsApp (Meta). You must be 18
> or over. Reply YES to agree. Type STOP at any time to delete everything."
>
> FR: "Meyalo enregistrera votre ville, votre langue et vos thèmes pour vous
> envoyer des événements adaptés. Les réponses sont automatiques ; tapez HUMAIN
> pour parler à une personne. Données gérées par Meyalo (Supabase, UE) et
> transmises via WhatsApp (Meta). Vous devez avoir 18 ans ou plus. Répondez OUI
> pour accepter. Tapez STOP à tout moment pour tout effacer."

Under-18s are refused (art. 9(3) needs a parent's consent, which a chat cannot
check). Supabase in the EU and Meta are transfers abroad (art. 32): note this in
the processing register and ask a lawyer how to show good faith while the
Authority is not working.

**Ordered build plan (start only after the core app has real published events):**
1. Core first: custom SMTP, curator account, at least 30 to 50 published events
   across the main cities (`docs/launch-plan.md`).
2. Lawyer review of the consent text, privacy page update (FR/EN), register entry.
3. Meta Business portfolio, new SIM, Cloud API app, display name review. Read the
   live rate card and policy again on that day.
4. Webhook Edge Function: verify token, HMAC check, deduplication, tests that a
   bad signature is rejected.
5. Opt-in flow, STOP and HUMAN commands, deletion path, inactivity purge job.
6. Menu matching (interactive list messages) against published events only.
7. Small pilot (friends, under 250 users), watch quality rating and costs.
8. Business verification, then a weekly opt-in digest template, if wanted.
9. Only then consider an LLM, limited to phrasing replies about Meyalo events,
   with no training on WhatsApp data (Meta terms 4.7) and a processor contract
   (art. 30, 32).
