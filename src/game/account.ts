// Player accounts: name + password (no email). Guests play with fixed defaults and earn nothing.
import { DEFAULT_LOADOUT, normalizeLoadout, type Loadout, type Gadget } from "./sim";
import { normalizeWallet, type Wallet } from "./economy";

export const GUEST_LOADOUT: Loadout = { ...DEFAULT_LOADOUT };
export const GUEST_GADGET: Gadget = "grapple";

export function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}
export function usernameError(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (u.length < 3 || u.length > 16) return "Name must be 3–16 characters";
  if (!/^[a-z0-9_-]+$/.test(u)) return "Use letters, numbers, _ or - only";
  return null;
}
/** Auth needs an email; derive a private, deterministic one from the name. */
export const accountEmail = (raw: string) => `${normalizeUsername(raw)}@players.gamma.local`;
export const guestName = (rand = Math.random()) => `Pilot-${Math.floor(rand * 900 + 100)}`;

export type Profile = { username: string; displayName: string; wallet: Wallet; loadout: Loadout; gadget: Gadget };
type Row = { username: string; display_name: string; coins: number; owned: string[]; equipped: string; loadout: unknown; gadget: string };
export function profileFromRow(r: Row): Profile {
  const g = r.gadget === "stim" || r.gadget === "none" ? r.gadget : "grapple";
  return { username: r.username, displayName: r.display_name, wallet: normalizeWallet({ coins: r.coins, owned: r.owned, equipped: r.equipped }),
    loadout: normalizeLoadout(r.loadout as Loadout), gadget: g };
}
/** What a player is actually allowed to use: guests always get the default kit. */
export function effectiveKit(profile: Profile | null) {
  if (!profile) return { loadout: GUEST_LOADOUT, gadget: GUEST_GADGET, skin: "default" };
  return { loadout: profile.loadout, gadget: profile.gadget, skin: profile.wallet.equipped };
}
/** Guests earn no GammaCoins. */
export const canEarn = (profile: Profile | null) => !!profile;
