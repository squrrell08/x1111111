CREATE OR REPLACE FUNCTION public.enforce_admin_railgun()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF (NEW.loadout->>'primary')::int = 10 AND NOT public.has_role(NEW.id, 'admin') THEN
    NEW.loadout := jsonb_set(NEW.loadout, '{primary}', '0'::jsonb);
  END IF;
  RETURN NEW;
END $function$;
UPDATE public.profiles SET loadout = jsonb_set(loadout, '{primary}', '0'::jsonb)
WHERE (loadout->>'primary')::int = 10 AND NOT public.has_role(id, 'admin');