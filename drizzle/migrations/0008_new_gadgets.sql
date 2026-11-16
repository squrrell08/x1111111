CREATE OR REPLACE FUNCTION public.save_player(_display_name text, _equipped text, _loadout jsonb, _gadget text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; lvl int; prim int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _gadget NOT IN ('grapple','stim','cloak','scanner','impulse','none') THEN _gadget := 'grapple'; END IF;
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