CREATE TABLE public.rooms (
  code text PRIMARY KEY,
  is_public boolean NOT NULL DEFAULT true,
  players int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
-- No direct table access for clients; only the functions below.

CREATE OR REPLACE FUNCTION public.matchmake()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c text;
BEGIN
  DELETE FROM rooms WHERE updated_at < now() - interval '10 minutes';
  SELECT code INTO c FROM rooms
   WHERE is_public AND players < 10 AND updated_at > now() - interval '20 seconds'
   ORDER BY players DESC, updated_at DESC LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF c IS NULL THEN
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    INSERT INTO rooms(code, is_public, players) VALUES (c, true, 1);
  ELSE
    UPDATE rooms SET players = players + 1, updated_at = now() WHERE code = c;
  END IF;
  RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.room_heartbeat(_code text, _players int)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE rooms SET players = greatest(0, least(10, _players)), updated_at = now()
  WHERE code = upper(left(_code, 8));
$$;

REVOKE ALL ON FUNCTION public.matchmake() FROM public;
REVOKE ALL ON FUNCTION public.room_heartbeat(text, int) FROM public;
GRANT EXECUTE ON FUNCTION public.matchmake() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.room_heartbeat(text, int) TO anon, authenticated;