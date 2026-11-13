ALTER TABLE public.profiles
  ADD COLUMN kills integer NOT NULL DEFAULT 0,
  ADD COLUMN deaths integer NOT NULL DEFAULT 0,
  ADD COLUMN assists integer NOT NULL DEFAULT 0,
  ADD COLUMN damage_dealt integer NOT NULL DEFAULT 0;

CREATE TABLE public.match_deaths (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  match_key text NOT NULL,
  victim uuid NOT NULL,
  killer uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_deaths_match_idx ON public.match_deaths (match_key, killer);
CREATE INDEX match_deaths_victim_idx ON public.match_deaths (victim, created_at);
CREATE TABLE public.match_wins (
  match_key text PRIMARY KEY,
  winner uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.match_deaths, public.match_wins TO service_role;
ALTER TABLE public.match_deaths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_wins ENABLE ROW LEVEL SECURITY;

-- Retire the self-reported payout: players can no longer award themselves coins.
REVOKE EXECUTE ON FUNCTION public.award_match(integer, boolean) FROM authenticated;
COMMENT ON FUNCTION public.award_match(integer, boolean) IS 'DEPRECATED: replaced by report_death / claim_win';
COMMENT ON COLUMN public.profiles.last_reward_at IS 'DEPRECATED: unused since verified stats';

-- Called by the VICTIM when they die online. Credits the killer and anyone who damaged them.
-- A player can only report their own death, so they can never credit themselves.
CREATE OR REPLACE FUNCTION public.report_death(_match text, _killer uuid, _damage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); k text; v int; total int := 0;
BEGIN
  IF me IS NULL OR _match IS NULL OR length(_match) > 40 THEN RETURN; END IF;
  -- respawn takes seconds; ignore death spam
  IF EXISTS (SELECT 1 FROM match_deaths WHERE victim = me AND created_at > now() - interval '1.5 seconds') THEN RETURN; END IF;
  IF _killer = me THEN _killer := NULL; END IF;
  IF _killer IS NOT NULL AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = _killer) THEN _killer := NULL; END IF;
  INSERT INTO match_deaths (match_key, victim, killer) VALUES (_match, me, _killer);
  UPDATE profiles SET deaths = deaths + 1 WHERE id = me;
  IF _killer IS NOT NULL THEN
    UPDATE profiles SET kills = kills + 1, coins = coins + 10 WHERE id = _killer;
  END IF;
  IF jsonb_typeof(_damage) = 'object' THEN
    FOR k, v IN SELECT key, least(greatest(coalesce((value #>> '{}')::numeric, 0), 0), 300)::int FROM jsonb_each(_damage) LOOP
      EXIT WHEN total >= 400;
      CONTINUE WHEN k !~ '^[0-9a-f-]{36}$' OR k::uuid = me;
      v := least(v, 400 - total); total := total + v;
      UPDATE profiles SET damage_dealt = damage_dealt + v,
        assists = assists + CASE WHEN k::uuid IS DISTINCT FROM _killer AND v >= 25 THEN 1 ELSE 0 END
        WHERE id = k::uuid;
    END LOOP;
  END IF;
END $$;

-- Win bonus only for a verified win: 20 confirmed kills in this match, first claimant only.
CREATE OR REPLACE FUNCTION public.claim_win(_match text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); mine int; best int; started timestamptz;
BEGIN
  IF me IS NULL THEN RETURN false; END IF;
  SELECT count(*) INTO mine FROM match_deaths WHERE match_key = _match AND killer = me;
  SELECT coalesce(max(c), 0), min(f) INTO best, started FROM (SELECT killer, count(*) c, min(created_at) f FROM match_deaths WHERE match_key = _match GROUP BY killer) s;
  IF mine = 0 OR mine < best THEN RETURN false; END IF;
  -- kill limit, or time limit (8 min) with the most confirmed kills
  IF mine < 20 AND (started IS NULL OR started > now() - interval '7 minutes') THEN RETURN false; END IF;
  INSERT INTO match_wins (match_key, winner) VALUES (_match, me) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE profiles SET coins = coins + 250 WHERE id = me;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.report_death(text, uuid, jsonb), public.claim_win(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_death(text, uuid, jsonb), public.claim_win(text) TO authenticated;