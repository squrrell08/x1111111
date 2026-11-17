// HUD symbols: weapon silhouettes, gadget glyphs and titan glyphs. All draw in currentColor.
import { Anchor, Syringe, EyeOff, Radar, Bomb, Ban, ChevronsRight, ArrowUpFromLine, Zap, ShieldHalf, Wind, Swords, CircleDot, Crosshair } from "lucide-react";
import { WEAPONS, type Gadget, type TitanId } from "./sim";
const ABILITY_ICONS = { ion: Zap, legion: ShieldHalf, ronin: Wind } as const;
export function TitanAbilityIcon({ titan, size = 26 }: { titan: TitanId; size?: number }) {
  const I = ABILITY_ICONS[titan]; return <I size={size} strokeWidth={1.6} aria-hidden />;
}

const ABILITY2_ICONS = { ion: CircleDot, legion: Crosshair, ronin: Swords } as const;
export function TitanAbility2Icon({ titan, size = 26 }: { titan: TitanId; size?: number }) {
  const I = ABILITY2_ICONS[titan]; return <I size={size} strokeWidth={1.6} aria-hidden />;
}

const GADGET_ICONS = { grapple: Anchor, stim: Syringe, cloak: EyeOff, scanner: Radar, impulse: Bomb, none: Ban } as const;
export function GadgetIcon({ gadget, size = 26 }: { gadget: Gadget; size?: number }) {
  const I = GADGET_ICONS[gadget]; return <I size={size} strokeWidth={1.6} aria-hidden />;
}
export const DashIcon = ({ size = 26 }: { size?: number }) => <ChevronsRight size={size} strokeWidth={1.6} aria-hidden />;
export const EjectIcon = ({ size = 26 }: { size?: number }) => <ArrowUpFromLine size={size} strokeWidth={1.6} aria-hidden />;

/** Titan head glyph (as in the titan meter ring). */
export const TitanGlyph = ({ size = 40 }: { size?: number }) => (
  <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden fill="currentColor">
    <path d="M20 3 L23 12 L20 10 L17 12 Z" />
    <path d="M8 18 L20 13 L32 18 L29 30 L20 35 L11 30 Z" opacity="0.9" />
    <path d="M14 21 H26 L24 25 H16 Z" fill="black" opacity="0.6" />
  </svg>
);

type Shape = { barrel: number; body: number; stock: number; mag: number; scope?: boolean; drum?: boolean; tube?: boolean; pistol?: boolean };
const SHAPES: Record<string, Shape> = {
  "Assault rifle": { barrel: 26, body: 44, stock: 22, mag: 14 },
  SMG: { barrel: 12, body: 36, stock: 14, mag: 16 },
  Shotgun: { barrel: 40, body: 36, stock: 24, mag: 0 },
  "Marksman rifle": { barrel: 34, body: 44, stock: 22, mag: 10, scope: true },
  "Sniper rifle": { barrel: 52, body: 44, stock: 24, mag: 8, scope: true },
  LMG: { barrel: 30, body: 50, stock: 22, mag: 0, drum: true },
  Pistol: { barrel: 0, body: 30, stock: 0, mag: 0, pistol: true },
  Revolver: { barrel: 10, body: 30, stock: 0, mag: 0, pistol: true },
  "Rocket launcher": { barrel: 0, body: 0, stock: 0, mag: 0, tube: true },
  Railgun: { barrel: 44, body: 48, stock: 20, mag: 8, scope: true },
  "Charge rifle": { barrel: 30, body: 52, stock: 18, mag: 0, scope: true },
};
/** Side-view silhouette for any weapon index (or a titan weapon class). */
export function WeaponIcon({ id, cls, width = 110 }: { id?: number; cls?: string; width?: number }) {
  const w = id !== undefined ? WEAPONS[id] : undefined;
  const c = cls ?? w?.cls ?? "Assault rifle";
  if (w?.melee) return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      <path d="M20 22 L80 16 L104 20 L80 24 Z" /><rect x="8" y="18" width="16" height="8" rx="2" /><rect x="22" y="14" width="3" height="16" />
    </svg>);
  if (c === "Titan sword") return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      <path d="M30 17 L108 15 L116 20 L108 25 L30 23 Z" /><rect x="24" y="10" width="5" height="20" /><rect x="6" y="17" width="18" height="6" rx="2" />
    </svg>);
  if (c.startsWith("Titan")) return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      <rect x="18" y="10" width="62" height="18" rx="2" /><rect x="80" y="14" width="34" height="8" /><rect x="30" y="4" width="34" height="6" />
      <rect x="26" y="28" width="10" height="10" /><rect x="6" y="14" width="12" height="12" />
    </svg>);
  const s = SHAPES[c] ?? SHAPES["Assault rifle"]!;
  if (s.tube || w?.rocket) return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      <rect x="6" y="10" width="104" height="14" rx="3" /><rect x="40" y="24" width="8" height="12" /><rect x="64" y="24" width="7" height="9" /><rect x="50" y="4" width="18" height="6" />
    </svg>);
  if (s.pistol) return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      <rect x="40" y="10" width={s.body + s.barrel} height="10" rx="1" /><path d="M42 20 H58 L54 38 H42 Z" />{c === "Revolver" && <rect x="56" y="14" width="12" height="10" rx="3" />}
    </svg>);
  const total = s.stock + s.body + s.barrel, x0 = (120 - total) / 2;
  const bx = x0 + s.stock, ex = bx + s.body;
  return (
    <svg viewBox="0 0 120 40" width={width} height={width / 3} aria-hidden fill="currentColor">
      {s.stock > 0 && <path d={`M${x0} 14 H${bx} V24 H${x0 + 4} L${x0} 28 Z`} />}
      <rect x={bx} y="11" width={s.body} height="12" rx="1" />
      <rect x={ex} y="14" width={s.barrel} height="4" />
      <path d={`M${bx + 8} 23 H${bx + 15} L${bx + 12} 33 H${bx + 6} Z`} />
      {s.mag > 0 && <path d={`M${bx + s.body * 0.5} 23 h7 l2 ${s.mag} h-7 Z`} />}
      {s.drum && <circle cx={bx + s.body * 0.55} cy="28" r="7" />}
      {s.scope && <rect x={bx + s.body * 0.2} y="4" width={s.body * 0.55} height="5" rx="2" />}
    </svg>);
}
