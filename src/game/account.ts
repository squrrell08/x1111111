// Player accounts: name + password. Guests play with fixed defaults and earn nothing.
import { DEFAULT_LOADOUT, normalizeLoadout, type Loadout, type Gadget } from "./sim";
import { normalizeWallet, skinsForLevel, type Wallet } from "./economy";
import { MAX_LEVEL, RAILGUN } from "./progression";
import { normalizeAttachments, type Attachments } from "./attachments";
import { WEAPONS, normalizeGadget } from "./sim";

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

export type Stats = { kills: number; deaths: number; assists: number; damage: number };
/** K/D shown with two decimals; with no deaths it equals kills. */
export const kdRatio = (s: Pick<Stats, "kills" | "deaths">) => (s.kills / Math.max(1, s.deaths)).toFixed(2);

export type Profile = {
  id: string;
  stats: Stats;
  username: string;
  displayName: string;
  wallet: Wallet;
  loadout: Loadout;
  gadget: Gadget;
  xp: number;
  level: number;
  attachments: Attachments;
};
type Row = {
  id: string;
  kills: number;
  deaths: number;
  assists: number;
  damage_dealt: number;
  username: string;
  display_name: string;
  coins: number;
  owned: string[];
  equipped: string;
  loadout: unknown;
  gadget: string;
  xp?: number;
  attachments?: unknown;
};
/** Presentation eligibility only; the backend independently enforces role access. */
export const accountWeaponAvailable = (id: number, isAdmin: boolean) => id !== RAILGUN || isAdmin;

export function profileFromRow(r: Row, isAdmin = false): Profile {
  const g = normalizeGadget(r.gadget);
  // levels are switched off for now: every account is fully unlocked
  const xp = r.xp ?? 0, level = MAX_LEVEL;
  const attachments = normalizeAttachments(r.attachments, level, WEAPONS);
  return {
    id: r.id, xp, level, attachments,
    stats: { kills: r.kills, deaths: r.deaths, assists: r.assists, damage: r.damage_dealt },
    username: r.username,
    displayName: r.display_name,
    wallet: normalizeWallet({ coins: r.coins, owned: skinsForLevel(level), equipped: r.equipped }),
    loadout: (() => { const l = normalizeLoadout(r.loadout as Loadout, level); return accountWeaponAvailable(l.primary, isAdmin) ? l : { ...l, primary: DEFAULT_LOADOUT.primary }; })(),
    gadget: g,
  };
}
/** What a player is actually allowed to use: guests always get the default kit. */
export function effectiveKit(profile: Profile | null) {
  if (!profile) return { loadout: GUEST_LOADOUT, gadget: GUEST_GADGET, skin: "default" };
  return { loadout: profile.loadout, gadget: profile.gadget, skin: profile.wallet.equipped };
}
/** Guests earn no GammaCoins. */
export const canEarn = (profile: Profile | null) => !!profile;
