CREATE OR REPLACE FUNCTION public.claim_win(_match text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); mine int; best int; started timestamptz;
BEGIN
  IF me IS NULL THEN RETURN false; END IF;
  SELECT count(*) INTO mine FROM match_deaths WHERE match_key = _match AND killer = me;
  SELECT coalesce(max(c), 0), min(f) INTO best, started FROM (SELECT killer, count(*) c, min(created_at) f FROM match_deaths WHERE match_key = _match GROUP BY killer) s;
  IF mine = 0 OR mine < best THEN RETURN false; END IF;
  -- kill limit, or time limit (5 min) with the most confirmed kills
  IF mine < 20 AND (started IS NULL OR started > now() - interval '4 minutes') THEN RETURN false; END IF;
  INSERT INTO match_wins (match_key, winner) VALUES (_match, me) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE profiles SET coins = coins + 250 WHERE id = me;
  RETURN true;
END $$;