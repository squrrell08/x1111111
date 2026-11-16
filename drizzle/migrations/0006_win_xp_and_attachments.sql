ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.attachment_unlock(_id text) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _id
    WHEN 'comp' THEN '{"slot":"muzzle","level":3}'::jsonb
    WHEN 'brake' THEN '{"slot":"muzzle","level":15}'::jsonb
    WHEN 'extmag' THEN '{"slot":"mag","level":6}'::jsonb
    WHEN 'speedmag' THEN '{"slot":"mag","level":12}'::jsonb
    WHEN 'vgrip' THEN '{"slot":"grip","level":8}'::jsonb
    WHEN 'agrip' THEN '{"slot":"grip","level":20}'::jsonb
    ELSE NULL END
$$;

CREATE OR REPLACE FUNCTION public.save_attachments(_att jsonb) RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; lvl int; result jsonb := '{}'::jsonb; wk text; wv jsonb; sk text; sv text; info jsonb; slots jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT public.player_level(xp) INTO lvl FROM public.profiles WHERE id = auth.uid();
  IF jsonb_typeof(_att) = 'object' THEN
    FOR wk, wv IN SELECT key, value FROM jsonb_each(_att) LOOP
      CONTINUE WHEN wk !~ '^[0-9]{1,2}$' OR jsonb_typeof(wv) <> 'object';
      slots := '{}'::jsonb;
      FOR sk, sv IN SELECT key, value #>> '{}' FROM jsonb_each(wv) LOOP
        info := public.attachment_unlock(sv);
        CONTINUE WHEN info IS NULL OR info->>'slot' <> sk OR (info->>'level')::int > lvl;
        slots := slots || jsonb_build_object(sk, sv);
      END LOOP;
      IF slots <> '{}'::jsonb THEN result := result || jsonb_build_object(wk, slots); END IF;
    END LOOP;
  END IF;
  UPDATE public.profiles SET attachments = result WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;

CREATE OR REPLACE FUNCTION public.claim_win(_match text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); mine int; best int; started timestamptz;
BEGIN
  IF me IS NULL THEN RETURN false; END IF;
  SELECT count(*) INTO mine FROM match_deaths WHERE match_key = _match AND killer = me;
  SELECT coalesce(max(c), 0), min(f) INTO best, started FROM (SELECT killer, count(*) c, min(created_at) f FROM match_deaths WHERE match_key = _match GROUP BY killer) s;
  IF mine = 0 OR mine < best THEN RETURN false; END IF;
  IF mine < 20 AND (started IS NULL OR started > now() - interval '4 minutes') THEN RETURN false; END IF;
  INSERT INTO match_wins (match_key, winner) VALUES (_match, me) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE profiles SET coins = coins + 250, xp = xp + 250 WHERE id = me;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.save_attachments(jsonb), public.claim_win(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_attachments(jsonb), public.claim_win(text) TO authenticated;