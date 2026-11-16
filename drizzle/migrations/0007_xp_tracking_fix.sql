CREATE OR REPLACE FUNCTION public.attachment_unlock(_id text) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _id
    WHEN 'comp' THEN '{"slot":"muzzle","level":2}'::jsonb
    WHEN 'extmag' THEN '{"slot":"mag","level":3}'::jsonb
    WHEN 'vgrip' THEN '{"slot":"grip","level":4}'::jsonb
    WHEN 'speedmag' THEN '{"slot":"mag","level":6}'::jsonb
    WHEN 'brake' THEN '{"slot":"muzzle","level":7}'::jsonb
    WHEN 'agrip' THEN '{"slot":"grip","level":9}'::jsonb
    ELSE NULL END
$$;

CREATE TABLE public.match_kills (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  match_key text NOT NULL,
  killer uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX match_kills_killer_idx ON public.match_kills (killer, created_at DESC);
GRANT ALL ON public.match_kills TO service_role;
ALTER TABLE public.match_kills ENABLE ROW LEVEL SECURITY;

-- Killer reports own kills for XP; only in a live public lobby with 2+ players, rate- and per-match capped.
CREATE OR REPLACE FUNCTION public.credit_kill(_match text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF me IS NULL OR _match IS NULL OR length(_match) > 60 THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM rooms WHERE code = split_part(_match, ':', 1) AND players >= 2 AND status = 'live' AND updated_at > now() - interval '20 seconds') THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM match_kills WHERE killer = me AND created_at > now() - interval '0.4 seconds') THEN RETURN; END IF;
  IF (SELECT count(*) FROM match_kills WHERE killer = me AND match_key = _match) >= 20 THEN RETURN; END IF;
  INSERT INTO match_kills (match_key, killer) VALUES (_match, me);
  UPDATE profiles SET xp = xp + 50 WHERE id = me;
END $$;
REVOKE EXECUTE ON FUNCTION public.credit_kill(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.credit_kill(text) TO authenticated;

-- Kill XP now comes from credit_kill; victims' reports add assist XP (25).
CREATE OR REPLACE FUNCTION public.report_death(_match text, _killer uuid, _damage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); k text; v int; total int := 0; ast boolean;
BEGIN
  IF me IS NULL OR _match IS NULL OR length(_match) > 60 THEN RETURN; END IF;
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
      ast := k::uuid IS DISTINCT FROM _killer AND v >= 25;
      UPDATE profiles SET damage_dealt = damage_dealt + v,
        assists = assists + CASE WHEN ast THEN 1 ELSE 0 END,
        xp = xp + CASE WHEN ast THEN 25 ELSE 0 END
        WHERE id = k::uuid;
    END LOOP;
  END IF;
END $$;