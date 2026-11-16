CREATE OR REPLACE FUNCTION public.enforce_admin_railgun()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(NEW.id, 'admin'::public.app_role) THEN
    IF NEW.loadout->>'primary' = '10' THEN
      NEW.loadout := jsonb_set(NEW.loadout, '{primary}', '0'::jsonb);
    END IF;
    IF NEW.loadout->>'secondary' = '10' THEN
      NEW.loadout := jsonb_set(NEW.loadout, '{secondary}', '1'::jsonb);
    END IF;
    IF NEW.loadout->>'melee' = '10' THEN
      NEW.loadout := jsonb_set(NEW.loadout, '{melee}', '3'::jsonb);
    END IF;
    NEW.attachments := NEW.attachments - '10';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_admin_railgun() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_admin_railgun BEFORE INSERT OR UPDATE OF loadout, attachments ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_admin_railgun();