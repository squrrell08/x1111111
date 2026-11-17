CREATE OR REPLACE FUNCTION public.save_player(_display_name text, _equipped text, _loadout jsonb, _gadget text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; lvl int; at int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _gadget NOT IN ('grapple','stim','cloak','scanner','impulse','none') THEN _gadget := 'grapple'; END IF;
  SELECT public.player_level(xp) INTO lvl FROM public.profiles WHERE id = auth.uid();
  at := coalesce((_loadout->>'antiTitan')::int, 11);
  IF at NOT IN (11,12,13,14) THEN at := 11; END IF;
  UPDATE public.profiles SET
    display_name = coalesce(nullif(left(btrim(_display_name), 16), ''), display_name),
    equipped = CASE WHEN public.skin_unlock_level(_equipped) <= lvl THEN _equipped ELSE equipped END,
    loadout = jsonb_build_object('primary', (_loadout->>'primary')::int, 'secondary', (_loadout->>'secondary')::int, 'antiTitan', at, 'melee', (_loadout->>'melee')::int),
    gadget = _gadget
  WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;
CREATE OR REPLACE FUNCTION public.enforce_admin_railgun()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- rail gun is open to every account again
  RETURN NEW;
END $$;