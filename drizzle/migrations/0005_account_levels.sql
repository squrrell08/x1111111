ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.player_level(_xp integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT least(50, greatest(1, floor((1 + sqrt(1 + 4 * greatest(_xp, 0) / 50.0)) / 2)::int))
$$;

CREATE OR REPLACE FUNCTION public.skin_unlock_level(_id text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _id WHEN 'default' THEN 1 WHEN 'arctic' THEN 5 WHEN 'jungle' THEN 10 WHEN 'midnight' THEN 20 WHEN 'crimson' THEN 30 WHEN 'gilded' THEN 40 ELSE 999 END
$$;

CREATE OR REPLACE FUNCTION public.report_death(_match text, _killer uuid, _damage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); k text; v int; total int := 0;
BEGIN
  IF me IS NULL OR _match IS NULL OR length(_match) > 40 THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM match_deaths WHERE victim = me AND created_at > now() - interval '1.5 seconds') THEN RETURN; END IF;
  IF _killer = me THEN _killer := NULL; END IF;
  IF _killer IS NOT NULL AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = _killer) THEN _killer := NULL; END IF;
  INSERT INTO match_deaths (match_key, victim, killer) VALUES (_match, me, _killer);
  UPDATE profiles SET deaths = deaths + 1 WHERE id = me;
  IF _killer IS NOT NULL THEN
    UPDATE profiles SET kills = kills + 1, coins = coins + 10, xp = xp + 50 WHERE id = _killer;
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

CREATE OR REPLACE FUNCTION public.save_player(_display_name text, _equipped text, _loadout jsonb, _gadget text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; lvl int; prim int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _gadget NOT IN ('grapple','stim','none') THEN _gadget := 'grapple'; END IF;
  SELECT public.player_level(xp) INTO lvl FROM public.profiles WHERE id = auth.uid();
  prim := (_loadout->>'primary')::int;
  IF prim = 10 AND lvl < 50 THEN prim := 0; END IF;
  UPDATE public.profiles SET
    display_name = coalesce(nullif(left(btrim(_display_name), 16), ''), display_name),
    equipped = CASE WHEN public.skin_unlock_level(_equipped) <= lvl THEN _equipped ELSE equipped END,
    loadout = jsonb_build_object('primary', prim, 'secondary', (_loadout->>'secondary')::int, 'melee', (_loadout->>'melee')::int),
    gadget = _gadget
  WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;

REVOKE EXECUTE ON FUNCTION public.buy_skin(text) FROM authenticated;
COMMENT ON FUNCTION public.buy_skin(text) IS 'DEPRECATED: skins are level rewards';
REVOKE EXECUTE ON FUNCTION public.report_death(text, uuid, jsonb), public.save_player(text, text, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_death(text, uuid, jsonb), public.save_player(text, text, jsonb, text) TO authenticated;