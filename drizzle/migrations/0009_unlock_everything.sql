CREATE OR REPLACE FUNCTION public.player_level(_xp integer)
 RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT 50 $$;

CREATE OR REPLACE FUNCTION public.save_attachments(_att jsonb)
 RETURNS profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p public.profiles; result jsonb := '{}'::jsonb; wk text; wv jsonb; sk text; sv text; info jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF jsonb_typeof(_att) = 'object' THEN
    FOR wk, wv IN SELECT key, value FROM jsonb_each(_att) LOOP
      CONTINUE WHEN wk !~ '^[0-9]{1,2}$' OR jsonb_typeof(wv) <> 'object';
      FOR sk, sv IN SELECT key, value #>> '{}' FROM jsonb_each(wv) LOOP
        info := public.attachment_unlock(sv);
        CONTINUE WHEN info IS NULL OR info->>'slot' <> sk;
        result := result || jsonb_build_object(wk, jsonb_build_object(sk, sv));
        EXIT;
      END LOOP;
    END LOOP;
  END IF;
  UPDATE public.profiles SET attachments = result WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $function$;