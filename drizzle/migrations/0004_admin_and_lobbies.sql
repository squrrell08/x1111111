CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
$$;

CREATE OR REPLACE FUNCTION public.admin_players()
RETURNS TABLE (id uuid, username text, display_name text, coins int, kills int, deaths int, assists int, damage_dealt int, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT p.id, p.username, p.display_name, p.coins, p.kills, p.deaths, p.assists, p.damage_dealt, p.created_at FROM profiles p ORDER BY p.created_at DESC;
END $$;
CREATE OR REPLACE FUNCTION public.admin_set_coins(_id uuid, _coins int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE profiles SET coins = greatest(0, least(_coins, 10000000)) WHERE id = _id;
END $$;
CREATE OR REPLACE FUNCTION public.admin_reset_stats(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE profiles SET kills = 0, deaths = 0, assists = 0, damage_dealt = 0 WHERE id = _id;
END $$;

ALTER TABLE public.rooms ADD COLUMN map_id text NOT NULL DEFAULT 'gallery',
  ADD COLUMN status text NOT NULL DEFAULT 'waiting',
  ADD COLUMN ends_at timestamptz;

CREATE OR REPLACE FUNCTION public.lobby_heartbeat(_code text, _players int, _map text, _status text, _remaining int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _code NOT IN ('LOBBY1','LOBBY2','LOBBY3','LOBBY4') THEN RETURN; END IF;
  INSERT INTO rooms (code, is_public, players, map_id, status, ends_at, updated_at)
  VALUES (_code, true, greatest(0, least(10, _players)), left(coalesce(_map,'gallery'), 16), left(coalesce(_status,'waiting'), 10),
          now() + make_interval(secs => greatest(0, least(coalesce(_remaining,0), 600))), now())
  ON CONFLICT (code) DO UPDATE SET players = EXCLUDED.players, map_id = EXCLUDED.map_id, status = EXCLUDED.status, ends_at = EXCLUDED.ends_at, updated_at = now();
END $$;

CREATE OR REPLACE FUNCTION public.list_lobbies()
RETURNS TABLE (code text, players int, map_id text, status text, remaining int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT l.code,
    CASE WHEN r.updated_at > now() - interval '15 seconds' THEN r.players ELSE 0 END,
    coalesce(r.map_id, 'gallery'),
    CASE WHEN r.updated_at > now() - interval '15 seconds' THEN r.status ELSE 'empty' END,
    CASE WHEN r.updated_at > now() - interval '15 seconds' AND r.status = 'live' THEN greatest(0, extract(epoch FROM r.ends_at - now()))::int ELSE 0 END
  FROM (VALUES ('LOBBY1'),('LOBBY2'),('LOBBY3'),('LOBBY4')) l(code)
  LEFT JOIN rooms r ON r.code = l.code ORDER BY l.code
$$;

REVOKE ALL ON FUNCTION public.admin_players(), public.admin_set_coins(uuid,int), public.admin_reset_stats(uuid), public.is_admin(), public.lobby_heartbeat(text,int,text,text,int), public.list_lobbies() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_players(), public.admin_set_coins(uuid,int), public.admin_reset_stats(uuid), public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.lobby_heartbeat(text,int,text,text,int), public.list_lobbies() TO anon, authenticated;