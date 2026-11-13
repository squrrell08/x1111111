// GammaCoin economy and character skins (pure, persisted by the UI).
export const COINS_PER_KILL = 10;
export const WIN_BONUS = 250;

export type Skin = { id: string; name: string; price: number; body: string; visor: string };
export const SKINS: Skin[] = [
  { id: "default", name: "Hazard", price: 0, body: "#e2572b", visor: "#ffd23f" },
  { id: "arctic", name: "Arctic", price: 200, body: "#dfe8ee", visor: "#4fc3f7" },
  { id: "jungle", name: "Jungle", price: 350, body: "#4d7a4a", visor: "#c6ff4f" },
  { id: "midnight", name: "Midnight", price: 500, body: "#23283a", visor: "#b06bff" },
  { id: "crimson", name: "Crimson", price: 750, body: "#9e1b24", visor: "#ffffff" },
  { id: "gilded", name: "Gilded", price: 1500, body: "#d9a21b", visor: "#1b1d20" },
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

export function buySkin(w: Wallet, id: string): Wallet {
  const s = SKINS.find((k) => k.id === id);
  if (!s || w.owned.includes(id) || w.coins < s.price) return w;
  return { coins: w.coins - s.price, owned: [...w.owned, id], equipped: id };
}

export function equipSkin(w: Wallet, id: string): Wallet {
  return w.owned.includes(id) ? { ...w, equipped: id } : w;
}
