// GammaCoin economy and character skins (pure, persisted by the UI).
export const COINS_PER_KILL = 10;
export const WIN_BONUS = 250;

export type Skin = { id: string; name: string; level: number; body: string; visor: string };
export const SKINS: Skin[] = [
  { id: "default", name: "Hazard", level: 1, body: "#e2572b", visor: "#ffd23f" },
  { id: "arctic", name: "Arctic", level: 5, body: "#dfe8ee", visor: "#4fc3f7" },
  { id: "jungle", name: "Jungle", level: 10, body: "#4d7a4a", visor: "#c6ff4f" },
  { id: "midnight", name: "Midnight", level: 20, body: "#23283a", visor: "#b06bff" },
  { id: "crimson", name: "Crimson", level: 30, body: "#9e1b24", visor: "#ffffff" },
  { id: "gilded", name: "Gilded", level: 40, body: "#d9a21b", visor: "#1b1d20" },
];
export const skinById = (id?: string) => SKINS.find((s) => s.id === id) ?? SKINS[0]!;

export type Wallet = { coins: number; owned: string[]; equipped: string };
export const DEFAULT_WALLET: Wallet = { coins: 0, owned: ["default"], equipped: "default" };

export function matchReward(kills: number, won: boolean) {
  return Math.max(0, Math.floor(kills)) * COINS_PER_KILL + (won ? WIN_BONUS : 0);
}

export function normalizeWallet(w: Partial<Wallet> | null | undefined): Wallet {
  const owned = Array.from(new Set(["default", ...(Array.isArray(w?.owned) ? w!.owned.filter((id) => SKINS.some((s) => s.id === id)) : [])]));
  const coins = typeof w?.coins === "number" && w.coins >= 0 ? Math.floor(w.coins) : 0;
  const equipped = w?.equipped && owned.includes(w.equipped) ? w.equipped : "default";
  return { coins, owned, equipped };
}

/** Skins unlocked by reaching a level. */
export const skinsForLevel = (level: number) => SKINS.filter((s) => s.level <= level).map((s) => s.id);

export function equipSkin(w: Wallet, id: string): Wallet {
  return w.owned.includes(id) ? { ...w, equipped: id } : w;
}
