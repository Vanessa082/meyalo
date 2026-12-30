-- ----------------------------------------------------------------------------
-- MEYALO 016: WHATSAPP EVENT ASSISTANT
-- docs/whatsapp-assistant-spec.md (agreed 2026-12-30). A menu-driven
-- WhatsApp assistant, adults only, separate opt-in. The webhook Edge
-- Function (supabase/functions/whatsapp-webhook) is the only client: it uses
-- the service role. App users, signed in or not, reach nothing here.
-- Tested by supabase/tests/13_whatsapp.test.sql.
-- ----------------------------------------------------------------------------

-- 1. Profiles: created only when the person agrees to the notice (FR8).
--    The phone number is never stored: phone_key is HMAC-SHA256 of it with
--    the WHATSAPP_PHONE_KEY function secret, as 64 lowercase hex characters.
--    The CHECK refuses anything else, so a raw number cannot slip in.
CREATE TABLE IF NOT EXISTS public.whatsapp_profiles (
  phone_key TEXT PRIMARY KEY CHECK (phone_key ~ '^[0-9a-f]{64}$'),
  language TEXT NOT NULL CHECK (language IN ('en', 'fr')),
  -- A launch city id (src/config/discovery/cities.ts). NULL until chosen,
  -- and NULL for "Online only".
  city_id TEXT CHECK (char_length(city_id) <= 40),
  -- Up to three topic ids; each must exist (trigger below).
  topics TEXT[] NOT NULL DEFAULT '{}',
  -- Which notice text the person agreed to, and when.
  consent_version TEXT NOT NULL CHECK (char_length(consent_version) <= 40),
  consented_at TIMESTAMPTZ NOT NULL,
  -- Adults only (spec §6): a profile cannot exist without this.
  adult_confirmed BOOLEAN NOT NULL CHECK (adult_confirmed),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Every message moves this forward (FR17); retention uses it.
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_profiles_last_active
  ON public.whatsapp_profiles (last_active_at);

-- A CHECK constraint cannot look at another table, so the topic rule is a
-- trigger. It raises check_violation (23514), the same error a CHECK gives.
CREATE OR REPLACE FUNCTION public.whatsapp_profiles_check_topics()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF cardinality(NEW.topics) > 3 THEN
    RAISE EXCEPTION 'At most 3 topics.' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(NEW.topics) AS chosen(id)
    WHERE chosen.id IS NULL
       OR NOT EXISTS (SELECT 1 FROM public.topics AS t WHERE t.id = chosen.id)
  ) THEN
    RAISE EXCEPTION 'Unknown topic.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS whatsapp_profiles_topics ON public.whatsapp_profiles;
CREATE TRIGGER whatsapp_profiles_topics
  BEFORE INSERT OR UPDATE OF topics ON public.whatsapp_profiles
  FOR EACH ROW EXECUTE FUNCTION public.whatsapp_profiles_check_topics();

-- 2. Seen messages: the dedupe record (FR3). Meta retries a delivery for up
--    to 36 hours; we keep a hash of the message id for 7 days.
CREATE TABLE IF NOT EXISTS public.whatsapp_seen_messages (
  message_key TEXT PRIMARY KEY CHECK (message_key ~ '^[0-9a-f]{64}$'),
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_seen_messages_seen
  ON public.whatsapp_seen_messages (seen_at);

-- 3. Access: RLS on with no policies, and no grants for app clients. Only
--    the service role (the webhook) reads and writes. Curators see nothing.
ALTER TABLE public.whatsapp_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_seen_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.whatsapp_profiles FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.whatsapp_profiles TO service_role;
REVOKE ALL ON TABLE public.whatsapp_seen_messages FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.whatsapp_seen_messages TO service_role;

-- 4. Matching events (FR11, FR12).
--    Events store their city as free text (events.city), not an id. The
--    app finds a city's id by comparing names without accents or case
--    (samePlace in src/services/geo.ts). Here the event's city is folded
--    the same way and turned into id form: accents and case removed, and
--    any run of other characters becomes '_'. So 'Yaoundé' -> 'yaounde',
--    ' DOUALA ' -> 'douala', 'Abong-Mbang' -> 'abong_mbang', which are the
--    ids in src/config/discovery/cities.ts.
--
--    p_city_id NULL, 'online' ("Online only") or 'other' (outside the
--    launch cities): virtual events only, never in-person ones. Those two
--    words are never compared with event city names, so an in-person event
--    whose city was typed as "Online" does not slip in.
--    p_topics NULL: any topic ("All upcoming in my city"). An empty array
--    matches nothing, since no event shares a topic with it.
--    p_limit is clamped to 1..10; NULL means 5.
--
--    SECURITY INVOKER: it runs with the caller's rights, so it can only see
--    what the caller already can. Only the service role may call it.
CREATE OR REPLACE FUNCTION public.whatsapp_matching_events(
  p_city_id TEXT,
  p_topics TEXT[],
  p_limit INT
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  start_at TIMESTAMPTZ,
  timezone TEXT,
  city TEXT,
  format TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT e.id, e.title, e.start_at, e.timezone, e.city, e.format
  -- events_public holds only published, checked events (011).
  FROM public.events_public AS e
  WHERE e.start_at > now()
    AND (
      e.format = 'virtual'
      OR (
        p_city_id IS NOT NULL
        AND p_city_id NOT IN ('online', 'other')
        AND trim(BOTH '_' FROM regexp_replace(
              public.search_text(e.city), '[^a-z0-9]+', '_', 'g')) = p_city_id
      )
    )
    -- EXISTS rather than a JOIN, so an event with two matching topics is
    -- listed once.
    AND (
      p_topics IS NULL
      OR EXISTS (
        SELECT 1 FROM public.event_topics AS link
        WHERE link.event_id = e.id AND link.topic_id = ANY (p_topics)
      )
    )
  ORDER BY e.start_at, e.id
  LIMIT greatest(1, least(10, coalesce(p_limit, 5)));
$$;

REVOKE ALL ON FUNCTION public.whatsapp_matching_events(TEXT, TEXT[], INT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_matching_events(TEXT, TEXT[], INT)
  TO service_role;

-- 5. Retention (014, 015) now also deletes WhatsApp profiles idle for 90
--    days (FR17) and dedupe records older than 7 days. The body is the
--    whole 015 version plus those two deletes.
CREATE OR REPLACE FUNCTION public.apply_retention()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deletions INTEGER;
  reports INTEGER;
  suggestions INTEGER;
  notes INTEGER;
  friend_plans INTEGER;
  whatsapp_profiles INTEGER;
  whatsapp_seen_messages INTEGER;
BEGIN
  DELETE FROM public.account_deletions
  WHERE deleted_at < now() - interval '3 years';
  GET DIAGNOSTICS deletions = ROW_COUNT;

  DELETE FROM public.reports
  WHERE created_at < now() - interval '12 months';
  GET DIAGNOSTICS reports = ROW_COUNT;

  DELETE FROM public.submissions AS s
  WHERE s.status <> 'under_review'
    AND s.updated_at < now() - interval '12 months'
    AND NOT EXISTS (
      SELECT 1 FROM public.events AS e WHERE e.source_submission_id = s.id
    );
  GET DIAGNOSTICS suggestions = ROW_COUNT;

  UPDATE public.submissions AS s
  SET note = NULL
  WHERE s.status <> 'under_review'
    AND s.updated_at < now() - interval '12 months'
    AND s.note IS NOT NULL;
  GET DIAGNOSTICS notes = ROW_COUNT;

  DELETE FROM public.friend_plans WHERE expires_at < now();
  GET DIAGNOSTICS friend_plans = ROW_COUNT;

  DELETE FROM public.whatsapp_profiles
  WHERE last_active_at < now() - interval '90 days';
  GET DIAGNOSTICS whatsapp_profiles = ROW_COUNT;

  DELETE FROM public.whatsapp_seen_messages
  WHERE seen_at < now() - interval '7 days';
  GET DIAGNOSTICS whatsapp_seen_messages = ROW_COUNT;

  RETURN jsonb_build_object(
    'deletion_records', deletions,
    'reports', reports,
    'suggestions', suggestions,
    'suggestion_notes', notes,
    'friend_plans', friend_plans,
    'whatsapp_profiles', whatsapp_profiles,
    'whatsapp_seen_messages', whatsapp_seen_messages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.apply_retention() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_retention() TO service_role;
