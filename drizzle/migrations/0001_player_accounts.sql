CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  display_name text NOT NULL,
  coins integer NOT NULL DEFAULT 0 CHECK (coins >= 0),
  owned text[] NOT NULL DEFAULT ARRAY['default'],
  equipped text NOT NULL DEFAULT 'default',
  loadout jsonb NOT NULL DEFAULT '{"primary":0,"secondary":1,"melee":3}',
  gadget text NOT NULL DEFAULT 'grapple',
  last_reward_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX profiles_username_key ON public.profiles (lower(username));
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_player() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u text := left(coalesce(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)), 16);
BEGIN
  INSERT INTO public.profiles (id, username, display_name) VALUES (NEW.id, u, u);
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created_player AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_player();

CREATE OR REPLACE FUNCTION public.skin_price(_id text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _id WHEN 'default' THEN 0 WHEN 'arctic' THEN 200 WHEN 'jungle' THEN 350 WHEN 'midnight' THEN 500 WHEN 'crimson' THEN 750 WHEN 'gilded' THEN 1500 ELSE NULL END
$$;

CREATE OR REPLACE FUNCTION public.buy_skin(_skin text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; price int := public.skin_price(_skin);
BEGIN
  IF auth.uid() IS NULL OR price IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF _skin = ANY(p.owned) THEN RETURN p; END IF;
  IF p.coins < price THEN RAISE EXCEPTION 'not enough GammaCoins'; END IF;
  UPDATE public.profiles SET coins = coins - price, owned = array_append(owned, _skin), equipped = _skin WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;

CREATE OR REPLACE FUNCTION public.award_match(_kills integer, _won boolean) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF p.last_reward_at IS NOT NULL AND p.last_reward_at > now() - interval '30 seconds' THEN RETURN p; END IF;
  UPDATE public.profiles SET coins = coins + least(greatest(_kills, 0), 20) * 10 + CASE WHEN _won THEN 250 ELSE 0 END, last_reward_at = now()
    WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;

CREATE OR REPLACE FUNCTION public.save_player(_display_name text, _equipped text, _loadout jsonb, _gadget text) RETURNS public.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not allowed'; END IF;
  IF _gadget NOT IN ('grapple','stim','none') THEN _gadget := 'grapple'; END IF;
  UPDATE public.profiles SET
    display_name = coalesce(nullif(left(btrim(_display_name), 16), ''), display_name),
    equipped = CASE WHEN _equipped = ANY(owned) THEN _equipped ELSE equipped END,
    loadout = jsonb_build_object('primary', (_loadout->>'primary')::int, 'secondary', (_loadout->>'secondary')::int, 'melee', (_loadout->>'melee')::int),
    gadget = _gadget
  WHERE id = auth.uid() RETURNING * INTO p;
  RETURN p;
END $$;

REVOKE EXECUTE ON FUNCTION public.buy_skin(text), public.award_match(integer, boolean), public.save_player(text, text, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buy_skin(text), public.award_match(integer, boolean), public.save_player(text, text, jsonb, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_player() FROM PUBLIC, anon, authenticated;