-- WhatsApp assistant (016, docs/whatsapp-assistant-spec.md): the profile and
-- dedupe tables are closed to app clients, topics are checked, matching
-- returns only published, checked, upcoming events in the city or online,
-- and retention removes idle profiles and old dedupe records. The
-- transaction rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(30);

-- 1. App clients cannot reach either table.
SET LOCAL ROLE anon;
SET LOCAL request.jwt.claims TO '{"role":"anon"}';
SELECT throws_ok($$ SELECT count(*) FROM public.whatsapp_profiles $$,
  '42501', NULL, 'anon cannot read profiles');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('a', 64), 'en', 'v1', now(), true) $$,
  '42501', NULL, 'anon cannot write profiles');
SELECT throws_ok($$ SELECT count(*) FROM public.whatsapp_seen_messages $$,
  '42501', NULL, 'anon cannot read seen messages');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_seen_messages (message_key) VALUES (repeat('a', 64)) $$,
  '42501', NULL, 'anon cannot write seen messages');
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims TO
  '{"sub":"a4000000-0000-4000-8000-00000000000a","role":"authenticated"}';
SELECT throws_ok($$ SELECT count(*) FROM public.whatsapp_profiles $$,
  '42501', NULL, 'a signed-in user cannot read profiles');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('a', 64), 'en', 'v1', now(), true) $$,
  '42501', NULL, 'a signed-in user cannot write profiles');
SELECT throws_ok($$ SELECT count(*) FROM public.whatsapp_seen_messages $$,
  '42501', NULL, 'a signed-in user cannot read seen messages');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_seen_messages (message_key) VALUES (repeat('a', 64)) $$,
  '42501', NULL, 'a signed-in user cannot write seen messages');
RESET ROLE;

-- 2. The webhook (service role) writes; the columns check what it writes.
SET LOCAL ROLE service_role;
SELECT lives_ok(
  $$ INSERT INTO public.whatsapp_profiles
       (phone_key, language, city_id, topics, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('a', 64), 'fr', 'douala', '{careers,technology,business}', 'v1', now(), true) $$,
  'the service role stores a profile with three topics');
SELECT lives_ok(
  $$ INSERT INTO public.whatsapp_seen_messages (message_key) VALUES (repeat('a', 64)) $$,
  'the service role stores a seen message');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, topics, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('b', 64), 'en', '{careers,technology,business,finance}', 'v1', now(), true) $$,
  '23514', NULL, 'four topics are refused');
SELECT throws_ok(
  $$ UPDATE public.whatsapp_profiles SET topics = '{careers,technology,business,finance}'
     WHERE phone_key = repeat('a', 64) $$,
  '23514', NULL, 'four topics are refused on update too');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, topics, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('b', 64), 'en', '{careers,astrology}', 'v1', now(), true) $$,
  '23514', NULL, 'an unknown topic is refused');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, consent_version, consented_at, adult_confirmed)
     VALUES ('+237600000000', 'en', 'v1', now(), true) $$,
  '23514', NULL, 'a raw phone number is not a phone key');
SELECT throws_ok(
  $$ INSERT INTO public.whatsapp_profiles (phone_key, language, consent_version, consented_at, adult_confirmed)
     VALUES (repeat('c', 64), 'en', 'v1', now(), false) $$,
  '23514', NULL, 'no profile without the adult confirmation');
RESET ROLE;

-- 3. Matching. Other events (seed data) go to draft so only fixtures count.
-- The claims set above would make the fixtures look like a user's inserts.
RESET request.jwt.claims;
SET LOCAL session_replication_role = replica;
UPDATE public.events SET publication_status = 'draft';
SET LOCAL session_replication_role = origin;

INSERT INTO public.events (
  id, title, description, format, category, start_at, city, country_code,
  organizer_name, source_url, source_type, publication_status, verification_state
) VALUES
  -- Online, soonest: matches any city.
  ('e4000000-0000-4000-8000-000000000001', 'pgtap wa online', 'fixture',
   'virtual', 'Test', now() + interval '1 day', NULL, 'CM',
   'pgtap wa org', 'https://example.com/wa-1', 'organizer_site', 'published', 'source_confirmed'),
  -- Douala, two topics: listed once.
  ('e4000000-0000-4000-8000-000000000002', 'pgtap wa douala', 'fixture',
   'in_person', 'Test', now() + interval '2 days', 'Douala', 'CM',
   'pgtap wa org', 'https://example.com/wa-2', 'organizer_site', 'published', 'source_confirmed'),
  -- Douala written differently, hybrid.
  ('e4000000-0000-4000-8000-000000000003', 'pgtap wa douala hybrid', 'fixture',
   'hybrid', 'Test', now() + interval '3 days', ' DOUALA ', 'CM',
   'pgtap wa org', 'https://example.com/wa-3', 'organizer_site', 'published', 'organizer_confirmed'),
  -- Yaoundé, with its accent.
  ('e4000000-0000-4000-8000-000000000004', 'pgtap wa yaounde', 'fixture',
   'in_person', 'Test', now() + interval '2 days', 'Yaoundé', 'CM',
   'pgtap wa org', 'https://example.com/wa-4', 'organizer_site', 'published', 'source_confirmed'),
  -- Douala, another topic only.
  ('e4000000-0000-4000-8000-000000000005', 'pgtap wa douala tech', 'fixture',
   'in_person', 'Test', now() + interval '4 days', 'Douala', 'CM',
   'pgtap wa org', 'https://example.com/wa-5', 'organizer_site', 'published', 'source_confirmed'),
  -- Douala, not checked yet.
  ('e4000000-0000-4000-8000-000000000006', 'pgtap wa douala draft', 'fixture',
   'in_person', 'Test', now() + interval '1 day', 'Douala', 'CM',
   'pgtap wa org', 'https://example.com/wa-6', 'organizer_site', 'draft', 'unreviewed'),
  -- Douala, already started.
  ('e4000000-0000-4000-8000-000000000007', 'pgtap wa douala past', 'fixture',
   'in_person', 'Test', now() - interval '1 hour', 'Douala', 'CM',
   'pgtap wa org', 'https://example.com/wa-7', 'organizer_site', 'published', 'source_confirmed'),
  -- In person, with "Online" typed as its city: still not an online event.
  ('e4000000-0000-4000-8000-000000000008', 'pgtap wa in person named online', 'fixture',
   'in_person', 'Test', now() + interval '2 days', 'Online', 'CM',
   'pgtap wa org', 'https://example.com/wa-8', 'organizer_site', 'published', 'source_confirmed');

INSERT INTO public.event_topics (event_id, topic_id) VALUES
  ('e4000000-0000-4000-8000-000000000001', 'careers'),
  ('e4000000-0000-4000-8000-000000000002', 'careers'),
  ('e4000000-0000-4000-8000-000000000002', 'business'),
  ('e4000000-0000-4000-8000-000000000003', 'careers'),
  ('e4000000-0000-4000-8000-000000000004', 'careers'),
  ('e4000000-0000-4000-8000-000000000005', 'technology'),
  ('e4000000-0000-4000-8000-000000000006', 'careers'),
  ('e4000000-0000-4000-8000-000000000007', 'careers'),
  ('e4000000-0000-4000-8000-000000000008', 'careers');

SET LOCAL ROLE service_role;
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events('douala', '{careers,business}', 10) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001',
        'e4000000-0000-4000-8000-000000000002',
        'e4000000-0000-4000-8000-000000000003'],
  'published, checked, upcoming events in the city or online that share a topic, once each, soonest first');
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events('douala', '{careers}', 2) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001',
        'e4000000-0000-4000-8000-000000000002'],
  'the limit keeps the soonest');
SELECT is(
  (SELECT count(*)::INT FROM public.whatsapp_matching_events('douala', NULL, 10)),
  4, 'no topics means any topic');
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events('yaounde', '{careers}', 10) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001',
        'e4000000-0000-4000-8000-000000000004'],
  'a city id matches the city name without its accent');
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events(NULL, '{careers}', 10) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001'],
  'no city means online events only');
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events('online', '{careers}', 10) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001'],
  '"online" means virtual events only, not a city named Online');
SELECT is(
  (SELECT array_agg(m.id::TEXT ORDER BY m.n)
   FROM public.whatsapp_matching_events('other', NULL, 10) WITH ORDINALITY AS m(id, title, start_at, timezone, city, format, n)),
  ARRAY['e4000000-0000-4000-8000-000000000001'],
  '"other" (outside the launch cities) means virtual events only');
SELECT is(
  (SELECT count(*)::INT FROM public.whatsapp_matching_events('douala', '{careers}', 0)),
  1, 'a limit below 1 returns one event');
RESET ROLE;

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claims TO '{"role":"anon"}';
SELECT throws_ok($$ SELECT * FROM public.whatsapp_matching_events('douala', NULL, 5) $$,
  '42501', NULL, 'anon cannot run matching');
RESET ROLE;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims TO
  '{"sub":"a4000000-0000-4000-8000-00000000000a","role":"authenticated"}';
SELECT throws_ok($$ SELECT * FROM public.whatsapp_matching_events('douala', NULL, 5) $$,
  '42501', NULL, 'a signed-in user cannot run matching');
RESET ROLE;

-- 4. Retention: idle profiles after 90 days, dedupe records after 7.
INSERT INTO public.whatsapp_profiles
  (phone_key, language, consent_version, consented_at, adult_confirmed, last_active_at)
VALUES
  (repeat('d', 64), 'en', 'v1', now() - interval '100 days', true, now() - interval '91 days'),
  (repeat('e', 64), 'en', 'v1', now() - interval '100 days', true, now() - interval '89 days');
INSERT INTO public.whatsapp_seen_messages (message_key, seen_at) VALUES
  (repeat('d', 64), now() - interval '8 days'),
  (repeat('e', 64), now() - interval '6 days');

CREATE TEMP TABLE retention_result AS SELECT public.apply_retention() AS result;

SELECT is((SELECT count(*)::INT FROM public.whatsapp_profiles WHERE phone_key = repeat('d', 64)),
  0, 'a profile idle for 91 days goes');
SELECT is((SELECT count(*)::INT FROM public.whatsapp_profiles WHERE phone_key = repeat('e', 64)),
  1, 'a profile idle for 89 days stays');
SELECT is((SELECT count(*)::INT FROM public.whatsapp_seen_messages WHERE message_key = repeat('d', 64)),
  0, 'a seen message from 8 days ago goes');
SELECT is((SELECT count(*)::INT FROM public.whatsapp_seen_messages WHERE message_key = repeat('e', 64)),
  1, 'a seen message from 6 days ago stays');
SELECT is(
  (SELECT row(result ->> 'whatsapp_profiles', result ->> 'whatsapp_seen_messages')::TEXT
   FROM retention_result),
  '(1,1)', 'retention reports both counts');

SELECT * FROM finish();
ROLLBACK;
