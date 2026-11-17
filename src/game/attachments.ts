// Weapon attachments (pure). Everything is unlocked for now; each weapon holds one attachment.
import type { Weapon } from "./sim";

export type AttachmentSlot = "muzzle" | "mag" | "grip";
export const ATTACHMENT_SLOTS: readonly AttachmentSlot[] = ["muzzle", "mag", "grip"];
export const SLOT_LABEL: Record<AttachmentSlot, string> = { muzzle: "Muzzle", mag: "Magazine", grip: "Grip" };
export type Attachment = {
  id: string; slot: AttachmentSlot; name: string; level: number; desc: string;
  recoil?: number; spread?: number; mag?: number; reload?: number;
};
export const ATTACHMENTS: Attachment[] = [
  { id: "comp", slot: "muzzle", name: "Compensator", level: 2, desc: "-25% recoil", recoil: 0.75 },
  { id: "brake", slot: "muzzle", name: "Muzzle Brake", level: 7, desc: "-15% recoil · -15% spread", recoil: 0.85, spread: 0.85 },
  { id: "extmag", slot: "mag", name: "Extended Mag", level: 3, desc: "+50% ammo · +15% reload time", mag: 1.5, reload: 1.15 },
  { id: "speedmag", slot: "mag", name: "Speed Mag", level: 6, desc: "-30% reload time", reload: 0.7 },
  { id: "vgrip", slot: "grip", name: "Vertical Grip", level: 4, desc: "-30% spread", spread: 0.7 },
  { id: "agrip", slot: "grip", name: "Angled Grip", level: 9, desc: "-15% recoil · -10% reload time", recoil: 0.85, reload: 0.9 },
];
export type WeaponAttachments = Partial<Record<AttachmentSlot, string>>;
export type Attachments = Record<string, WeaponAttachments>;

export const attachmentById = (id?: string) => ATTACHMENTS.find((a) => a.id === id);
/** Melee takes no attachments; the rocket launcher only takes a magazine. */
export const attachmentSlotsFor = (w: Weapon | undefined): readonly AttachmentSlot[] =>
  !w || w.melee ? [] : w.rocket ? ["mag"] : ATTACHMENT_SLOTS;
/** The rocket launcher only accepts the Extended Mag. */
export const attachmentFits = (w: Weapon | undefined, a: Attachment) =>
  attachmentSlotsFor(w).includes(a.slot) && (!w?.rocket || a.id === "extmag") && (!w?.titanMult || a.slot === "mag");
export const ROCKET_EXTMAG = 3;
/** Extended Mag on the rail gun: 120 rounds and no recoil. */
export const RAIL_EXTMAG = 120;

export function normalizeAttachments(value: unknown, level: number, weapons: readonly Weapon[]): Attachments {
  const out: Attachments = {};
  if (!value || typeof value !== "object") return out;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const slots = attachmentSlotsFor(weapons[Number(key)]);
    if (!raw || typeof raw !== "object") continue;
    const picked: WeaponAttachments = {};
    for (const slot of slots) {
      const a = attachmentById((raw as Record<string, unknown>)[slot] as string);
      if (a && a.slot === slot && a.level <= level && attachmentFits(weapons[Number(key)], a)) picked[slot] = a.id;
    }
    // only one attachment per weapon
    const first = Object.entries(picked)[0];
    if (first) out[key] = { [first[0]]: first[1] };
  }
  return out;
}

/** Weapon stats with attachments applied, plus a recoil multiplier. */
/** The 120-round no-recoil rail mag is admin-only; everyone else gets a normal Extended Mag. */
export function applyAttachments(w: Weapon, att: WeaponAttachments | undefined, admin = false): Weapon & { recoilMul: number } {
  let recoil = 1, spread = 1, mag = 1, reload = 1;
  for (const slot of attachmentSlotsFor(w)) {
    const a = attachmentById(att?.[slot]);
    if (!a || !attachmentFits(w, a)) continue;
    if (w.rocket && !w.titanMult) { mag = ROCKET_EXTMAG / w.mag; continue; }
    if (w.pierce && admin && a.id === "extmag") { mag = RAIL_EXTMAG / w.mag; recoil = 0; continue; }
    recoil *= a.recoil ?? 1; spread *= a.spread ?? 1; mag *= a.mag ?? 1; reload *= a.reload ?? 1;
  }
  return { ...w, spread: w.spread * spread, mag: Math.round(w.mag * mag), reload: +(w.reload * reload).toFixed(2), recoilMul: w.pierce && admin && att?.mag === "extmag" ? 0 : recoil };
}

/** Description adjusted for weapon-specific effects. */
export const attachmentDesc = (w: Weapon | undefined, a: Attachment, admin = false) =>
  a.id === "extmag" && w?.pierce && admin ? `${RAIL_EXTMAG} rounds · no recoil` : a.id === "extmag" && w?.rocket ? `${ROCKET_EXTMAG} rockets` : a.desc;
