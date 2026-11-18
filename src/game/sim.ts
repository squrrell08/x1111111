// Pure game rules: no React, no three.js.
import { applyAttachments, type Attachments } from "./attachments";
import { freshRecoil, kickRecoil, recoverRecoil, type RecoilState } from "./recoil";
export type Vec3 = { x: number; y: number; z: number };
export type Box = { min: Vec3; max: Vec3; kind: "floor" | "container" | "wall" | "bridge" | "booth" };

export const TUNING = {
  GRAVITY: 24,
  WALK_SPEED: 9,
  SPRINT_SPEED: 14,
  AIR_ACCEL: 18,
  GROUND_ACCEL: 70,
  GROUND_DRAG: 10,
  JUMP_V: 8.5,
  DOUBLE_JUMP_V: 8,
  WALLRUN_MIN_SPEED: 6,
  WALLRUN_GRAVITY: 3,
  WALLRUN_MAX_TIME: 1.6,
  WALLRUN_BOOST: 1.08,
  WALLJUMP_OUT: 7,
  WALLJUMP_UP: 8,
  RADIUS: 0.4,
  HEIGHT: 1.8,
  /** pilots render and get hit 35% larger than their movement body */
  PILOT_SCALE: 1.35,
  HEADSHOT_MULT: 1.5,
  EYE: 1.6,
  MAX_SPEED: 30,
  GRAPPLE_RANGE: 32,
  GRAPPLE_PULL: 46,
  GRAPPLE_MAX_SPEED: 30,
  GRAPPLE_GRAVITY_SCALE: 0.35,
  GRAPPLE_RELEASE_DIST: 1.6,
  GRAPPLE_MAX_TIME: 2.5,
  GRAPPLE_COOLDOWN: 1.2,
  STIM_COOLDOWN: 15,
  /** health restored to the killer on each kill (capped at 100) */
  KILL_HEAL: 50,
  STIM_DURATION: 6,
  STIM_SPEED_MULTIPLIER: 1.35,
  SLIDE_MIN_SPEED: 6,
  SLIDE_BOOST: 1.25,
  SLIDE_DURATION: 1.1,
  SLIDE_DRAG: 0.65,
  SLIDE_HEIGHT: 1,
  SLIDE_EYE: 0.8,
  MOMENTUM_DRAG: 0.9,
  KILLS_TO_WIN: 20,
  MATCH_TIME: 5 * 60,
  RESPAWN_TIME: 2,
  BOT_COUNT: 5,
  SCOPE_FOV: 25,
  SCOPE_SENS: 0.25,
  ROCKET_JUMP_IMPULSE: 30,
  ROCKET_JUMP_UP_SCALE: 1.2,
  ROCKET_SELF_DAMAGE: 0.15,
  CLOAK_DURATION: 5,
  CLOAK_COOLDOWN: 20,
  /** bots only notice a cloaked enemy this close */
  CLOAK_REVEAL_DIST: 6,
  SCAN_DURATION: 4,
  SCAN_RANGE: 35,
  SCAN_COOLDOWN: 18,
  NADE_COOLDOWN: 8,
  NADE_SPEED: 20,
  NADE_FUSE: 1.2,
  NADE_RADIUS: 7,
  NADE_DAMAGE: 25,
  NADE_IMPULSE: 24,
  /** seconds to fill the titan meter passively */
  TITAN_BUILD_TIME: 90,
  /** meter % gained per kill */
  TITAN_KILL_BONUS: 20,
  TITAN_DROP_TIME: 3,
  /** titan size multiplier over the original 4.5 m chassis (models and hitboxes both use it) */
  TITAN_SIZE: 1.6,
  TITAN_EMBARK_DIST: 6.4,
  TITAN_RADIUS: 1.92,
  TITAN_HEIGHT: 7.2,
  TITAN_EYE: 6.4,
  /** boarding animation length: titan kneels, pilot climbs in, hatch shuts; controls locked meanwhile */
  TITAN_EMBARK_TIME: 1.4,
  /** grappling an enemy pilot yanks them toward you at this speed */
  GRAPPLE_YANK: 20,
  TITAN_EJECT_V: 18,
  /** titan dash: Space spends a charge */
  TITAN_DASH_SPEED: 24,
  TITAN_DASH_CHARGES: 3,
  TITAN_DASH_RECHARGE: 5,
  TITAN_DASH_TIME: 0.25,
  /** Charge Rifle: seconds the trigger must be held before the beam fires */
  CHARGE_TIME: 0.8,
  /** Archer: seconds of aim on a titan to lock, lock cone (radians), homing turn rate (rad/s) */
  LOCK_TIME: 1.2,
  LOCK_CONE: 0.14,
  HOMING_TURN: 2.6,
  /** ledge mantle: highest ledge above the feet a pilot can climb from mid-air */
  MANTLE_HEIGHT: 1.8,
  /** knife magnetism: range and forward cone (dot product) that snaps a swing onto a target */
  LUNGE_RANGE: 3.5,
  LUNGE_CONE: 0.75,
  LUNGE_SPEED: 12,
  /** doomed titans keep this much emergency hull, which drains per second */
  TITAN_DOOM_HP: 500,
  TITAN_DOOM_DECAY: 25,
  /** rodeo: seconds to rip the hatch, hull damage dealt, launch speed off the titan */
  RODEO_TIME: 2,
  RODEO_DAMAGE: 1200,
  RODEO_LAUNCH: 14,
  /** disembarked titans guard: engage range and fire-rate multiplier vs piloted */
  AUTO_TITAN_RANGE: 60,
  AUTO_TITAN_RATE: 0.5,
  /** autopilot shots deal this fraction of normal damage (75% nerf) */
  AUTO_TITAN_DAMAGE: 0.25,
  /** empty titans patrol around where they were left: radius (m) and walk speed (m/s) */
  AUTO_TITAN_PATROL_RADIUS: 18,
  AUTO_TITAN_PATROL_SPEED: 4,
};

export type TitanId = "ion" | "legion" | "ronin";
export type TitanAbility = { name: string; desc: string; cooldown: number; duration: number };
export type TitanSpec = { id: TitanId; name: string; cls: string; desc: string; hp: number; speed: number; weapon: Weapon; ability: TitanAbility; ability2: { name: string; desc: string } };
/** Arclight's charged beam, fired by its ability. */
export const LASER_SHOT: Weapon = { name: "Laser Shot", cls: "Titan laser", damage: 700, rpm: 60, mag: 1, reload: 0, spread: 0, pellets: 1, auto: false, range: 220 };
export const TITAN_SHIELD_SCALE = 0.25;
export const PHASE_DASH_SPEED = 34;
/** Wraith's broadsword, swung with fire while the sword is drawn. */
export const TITAN_SWORD: Weapon = { name: "Broadsword", cls: "Titan sword", damage: 500, rpm: 75, mag: 0, reload: 0, spread: 0, pellets: 1, auto: true, range: 7.5, melee: true };
/** Sword block (aim held with the sword out) lets this fraction of damage through. */
export const SWORD_BLOCK_SCALE = 0.15;
/** Vortex shield: seconds of energy when full, and regen per second while lowered. */
export const VORTEX_TIME = 4, VORTEX_REGEN = 0.25;
/** Bulwark's long-range mode: tighter, slower, harder-hitting cannon. */
export const LONG_RANGE_CANNON: Weapon = { name: "Predator Cannon (Long Range)", cls: "Titan minigun", damage: 38, rpm: 600, mag: 100, reload: 4, spread: 0.006, pellets: 1, auto: true, range: 200 };
export const TITANS: TitanSpec[] = [
  { id: "ion", name: "Arclight", cls: "Balanced", desc: "Rapid energy bolts with a long reach.", hp: 2500, speed: 7,
    weapon: { name: "Splitter Rifle", cls: "Titan rifle", damage: 45, rpm: 400, mag: 40, reload: 2.5, spread: 0.01, pellets: 1, auto: true, range: 160 },
    ability: { name: "Laser Shot", desc: "Instant 700-damage beam.", cooldown: 10, duration: 0.3 }, ability2: { name: "Vortex Shield", desc: "Toggle a shield that absorbs all incoming fire while energy lasts." } },
  { id: "legion", name: "Bulwark", cls: "Heavy", desc: "Spinning cannon that shreds at mid range.", hp: 3500, speed: 5.5,
    weapon: { name: "Predator Cannon", cls: "Titan minigun", damage: 30, rpm: 900, mag: 100, reload: 4, spread: 0.03, pellets: 1, auto: true, range: 140 },
    ability: { name: "Gun Shield", desc: "Takes 75% less damage for 5 s.", cooldown: 14, duration: 5 }, ability2: { name: "Mode Switch", desc: "Toggle between close-range spray and tight long-range fire." } },
  { id: "ronin", name: "Wraith", cls: "Assault", desc: "Wide shotgun blasts for close brawls.", hp: 1800, speed: 9.5,
    weapon: { name: "Leadwall", cls: "Titan shotgun", damage: 22, rpm: 110, mag: 6, reload: 2.2, spread: 0.06, pellets: 8, auto: false, range: 45 },
    ability: { name: "Phase Dash", desc: "Blink forward, untouchable for 0.8 s.", cooldown: 10, duration: 0.8 }, ability2: { name: "Broadsword", desc: "Draw or stow a giant sword: fire to swing, aim to block bullets." } },
];
export const titanById = (id: unknown) => TITANS.find((t) => t.id === id) ?? TITANS[0]!;
export function normalizeTitan(value: unknown): TitanId { return titanById(value).id; }
/** A called-in titan: falls until landAt, then can be boarded. */
export type TitanUnit = { pos: Vec3; yaw: number; hp: number; landAt: number; doomed?: boolean; nextShot?: number; home?: Vec3; goal?: Vec3 | null; goalUntil?: number };

export type Weapon = {
  name: string; cls: string; damage: number; rpm: number; mag: number; reload: number;
  spread: number; pellets: number; auto: boolean; range: number; melee?: boolean; pierce?: boolean; titanMult?: number;
  /** hold-to-fire charge (Charge Rifle) or titan lock-on required before firing (Archer) */
  charge?: boolean; lock?: boolean;
  rocket?: { speed: number; radius: number };
};
export const WEAPONS: Weapon[] = [
  { name: "Aster-16", cls: "Assault rifle", damage: 24, rpm: 650, mag: 30, reload: 1.4, spread: 0.012, pellets: 1, auto: true, range: 120 },
  { name: "Pulse-9", cls: "SMG", damage: 16, rpm: 950, mag: 36, reload: 1.1, spread: 0.028, pellets: 1, auto: true, range: 60 },
  { name: "Breaker-12", cls: "Shotgun", damage: 14, rpm: 90, mag: 6, reload: 1.8, spread: 0.07, pellets: 9, auto: false, range: 30 },
  { name: "Knife", cls: "Melee", damage: 100, rpm: 100, mag: 0, reload: 0, spread: 0, pellets: 1, auto: false, range: 2.4, melee: true },
  { name: "Vantage-7", cls: "Marksman rifle", damage: 55, rpm: 240, mag: 12, reload: 1.7, spread: 0.003, pellets: 1, auto: false, range: 160 },
  { name: "Longshot-50", cls: "Sniper rifle", damage: 100, rpm: 50, mag: 3, reload: 2.2, spread: 0.001, pellets: 1, auto: false, range: 200 },
  { name: "Bastion-60", cls: "LMG", damage: 22, rpm: 720, mag: 60, reload: 2.8, spread: 0.022, pellets: 1, auto: true, range: 100 },
  { name: "Kestrel-9", cls: "Pistol", damage: 28, rpm: 420, mag: 15, reload: 0.9, spread: 0.01, pellets: 1, auto: false, range: 70 },
  { name: "Iron-6", cls: "Revolver", damage: 60, rpm: 160, mag: 6, reload: 1.8, spread: 0.006, pellets: 1, auto: false, range: 90 },
  { name: "Rupture-RL", cls: "Rocket launcher", damage: 120, rpm: 40, mag: 1, reload: 2.4, spread: 0, pellets: 1, auto: false, range: 120, rocket: { speed: 32, radius: 5 } },
  { name: "Arc-Rail", cls: "Railgun", damage: 150, rpm: 1200, mag: 5, reload: 2.6, spread: 0, pellets: 1, auto: true, range: 250, pierce: true },
  // Anti-titan (slot 3): weak against pilots, multiplied damage against titans
  { name: "Charge Rifle", cls: "Charge rifle", damage: 45, rpm: 50, mag: 4, reload: 2.4, spread: 0, pellets: 1, auto: false, range: 220, titanMult: 6, charge: true },
  { name: "Mag Launcher", cls: "Mag launcher", damage: 35, rpm: 160, mag: 4, reload: 2.6, spread: 0, pellets: 1, auto: false, range: 90, rocket: { speed: 38, radius: 3 }, titanMult: 4.5 },
  { name: "Thunderbolt", cls: "Thunderbolt", damage: 60, rpm: 45, mag: 2, reload: 3, spread: 0, pellets: 1, auto: false, range: 140, rocket: { speed: 16, radius: 9 }, titanMult: 6 },
  { name: "Archer", cls: "Archer", damage: 70, rpm: 40, mag: 1, reload: 2.8, spread: 0, pellets: 1, auto: false, range: 320, rocket: { speed: 70, radius: 3.5 }, titanMult: 7, lock: true },
];

export type Loadout = { primary: number; secondary: number; antiTitan: number; melee: number };
export const LOADOUT_SLOTS = ["primary", "secondary", "antiTitan", "melee"] as const;
export const SLOT_WEAPONS: Record<keyof Loadout, readonly number[]> = { primary: [0, 2, 4, 5, 6, 10], secondary: [1, 7, 8, 9], antiTitan: [11, 12, 13, 14], melee: [3] };
export const DEFAULT_LOADOUT: Loadout = { primary: 0, secondary: 1, antiTitan: 11, melee: 3 };
export const GADGETS = ["grapple", "stim", "cloak", "scanner", "impulse", "none"] as const;
export type Gadget = (typeof GADGETS)[number];
export function normalizeGadget(value: unknown): Gadget { return (GADGETS as readonly unknown[]).includes(value) ? value as Gadget : "grapple"; }
export function equipGadget(f: Fighter, gadget: Gadget) {
  f.gadget = normalizeGadget(gadget);
  if (f.gadget !== "grapple") { f.grapple = null; f.grappleHeld = false; }
  if (f.gadget !== "stim") f.stimUntil = 0;
  if (f.gadget !== "cloak") f.cloakUntil = 0;
  if (f.gadget !== "scanner") f.scanUntil = 0;
}
/** Remote players report cloak in snapshots; local fighters use their own timer. */
export const isCloaked = (g: Game, f: Fighter) => f.alive && (f.remote ? !!f.cloaked : g.time < f.cloakUntil);
/** Enemies the viewer's active scan reveals through walls. */
export function scannedBy(g: Game, viewer: Fighter, f: Fighter) {
  return f !== viewer && f.alive && g.time < viewer.scanUntil && Math.sqrt(dist2(viewer.pos, f.pos)) <= TUNING.SCAN_RANGE;
}
export function capMovementSpeed(f: Fighter) {
  const speed = Math.hypot(f.vel.x, f.vel.z);
  if (speed > TUNING.MAX_SPEED) { const scale = TUNING.MAX_SPEED / speed; f.vel.x *= scale; f.vel.z *= scale; }
}
/** Level-locked weapons (rail gun at 50); defaults to unrestricted for already-validated kits. */
export function normalizeLoadout(value: unknown, level = 50): Loadout {
  const candidate = value && typeof value === "object" ? value as Partial<Loadout> : {};
  const valid = (slot: keyof Loadout) => {
    const id = candidate[slot];
    return typeof id === "number" && SLOT_WEAPONS[slot].includes(id) && (id !== 10 || level >= 50) ? id : DEFAULT_LOADOUT[slot];
  };
  return { primary: valid("primary"), secondary: valid("secondary"), antiTitan: valid("antiTitan"), melee: valid("melee") };
}
export function weaponForSlot(f: Fighter, slot: number): number | null {
  const key = LOADOUT_SLOTS[slot];
  return key ? f.loadout[key] : null;
}

export type Sight = "iron" | "red-dot" | "scope" | "focus";
export function weaponSight(weapon: number): Sight {
  const w = WEAPONS[weapon];
  if (w?.melee) return "focus";
  if (w?.cls === "Sniper rifle" || w?.cls === "Marksman rifle" || w?.cls === "Railgun" || w?.cls === "Charge rifle") return "scope";
  if (w?.cls === "Assault rifle" || w?.cls === "SMG" || w?.cls === "LMG") return "red-dot";
  return "iron";
}
export function isAiming(f: Fighter, aimHeld: boolean) { return aimHeld && f.alive && !f.reloadUntil && weaponSight(f.weapon) === "scope"; }
export function isScoped(f: Fighter, aimHeld: boolean) { return isAiming(f, aimHeld) && weaponSight(f.weapon) === "scope"; }
export function aimingFov(f: Fighter, aimHeld: boolean, normalFov: number) {
  if (!isAiming(f, aimHeld)) return normalFov;
  if (isScoped(f, aimHeld)) return Math.min(normalFov, WEAPONS[f.weapon]?.cls === "Sniper rifle" ? TUNING.SCOPE_FOV : 40);
  return normalFov * (weaponSight(f.weapon) === "focus" ? 0.9 : 0.75);
}

const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind: Box["kind"]): Box => ({
  min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, kind,
});

export type MapId = "classic" | "gallery" | "foundry" | "exoplanet" | "shipment";
export const MAP_NAMES: Record<MapId, string> = { classic: "Stackyard · Classic", gallery: "Stackyard · Two-level", foundry: "Foundry · Split decks", exoplanet: "Exoplanet · Large", shipment: "Shipment · Joke" };
/** Other arenas stay buildable but are out of rotation for now. */
export const MAP_ROTATION: readonly MapId[] = ["exoplanet"];
/** Next map from post-game votes (netId/voter -> map). Most votes wins; ties and no votes fall back to rotation order. */
export function tallyMapVotes(votes: Record<string, MapId>, current: MapId): MapId {
  const counts = new Map<MapId, number>();
  for (const m of Object.values(votes)) if (MAP_ROTATION.includes(m)) counts.set(m, (counts.get(m) ?? 0) + 1);
  const top = Math.max(0, ...counts.values());
  if (top === 0) return nextMap(current);
  const order = [...Array(MAP_ROTATION.length)].map((_, i) => MAP_ROTATION[(MAP_ROTATION.indexOf(current) + 1 + i) % MAP_ROTATION.length]!);
  return order.find((m) => counts.get(m) === top)!;
}
export function nextMap(map: MapId): MapId { return MAP_ROTATION[(MAP_ROTATION.indexOf(map) + 1) % MAP_ROTATION.length] ?? "exoplanet"; }

// Original Stackyard blockout, retained alongside the two-level arena.
export function buildClassicStackyard(): Box[] {
  const m: Box[] = [b(-30, -1, -30, 30, 0, 30, "floor")];
  m.push(b(-31, 0, -31, 31, 8, -30, "wall"), b(-31, 0, 30, 31, 8, 31, "wall"));
  m.push(b(-31, 0, -30, -30, 8, 30, "wall"), b(30, 0, -30, 31, 8, 30, "wall"));
  const c = (x: number, z: number, rot: boolean, h = 1) => {
    const hx = rot ? 3 : 1.2, hz = rot ? 1.2 : 3;
    m.push(b(x - hx, 0, z - hz, x + hx, 2.6 * h, z + hz, "container"));
  };
  c(-20, -18, false, 2); c(-16, -18, false); c(-8, -22, true); c(6, -20, true, 2);
  c(18, -16, false); c(22, -16, false, 2); c(-22, 6, true); c(-14, 12, false, 2);
  c(-6, 18, true); c(10, 14, false); c(14, 20, true, 2); c(22, 8, false);
  c(-24, 22, true); c(2, 8, true); c(-4, -8, true);
  m.push(b(-18, 0, -3.5, -6, 5, -3, "wall"), b(6, 0, 3, 18, 5, 3.5, "wall"));
  m.push(b(-10, 4, -12, 10, 4.4, -9, "bridge"));
  m.push(b(-16, 0, -12, -10, 1.4, -9, "bridge"), b(-13, 1.4, -12, -10, 2.8, -9, "bridge"));
  m.push(b(10, 0, -12, 16, 1.4, -9, "bridge"), b(10, 1.4, -12, 13, 2.8, -9, "bridge"));
  m.push(b(20, 0, 20, 27, 3.5, 27, "booth"));
  return m;
}

// Two-tier Stackyard: ground courtyard and a connected upper gallery at 6 m.
export function buildStackyard(): Box[] {
  const m: Box[] = [b(-30, -1, -30, 30, 0, 30, "floor")];
  m.push(b(-31, 0, -31, 31, 11, -30, "wall"), b(-31, 0, 30, 31, 11, 31, "wall"));
  m.push(b(-31, 0, -30, -30, 11, 30, "wall"), b(30, 0, -30, 31, 11, 30, "wall"));
  const c = (x: number, z: number, rot: boolean, y = 0, h = 2.6) => {
    const hx = rot ? 3 : 1.2, hz = rot ? 1.2 : 3;
    m.push(b(x - hx, y, z - hz, x + hx, y + h, z + hz, "container"));
  };
  // Wide perimeter gallery and central crossing; open underneath.
  m.push(b(-26, 5.6, -26, -18, 6, 26, "bridge"), b(18, 5.6, -26, 26, 6, 26, "bridge"));
  m.push(b(-18, 5.6, -26, 18, 6, -18, "bridge"), b(-18, 5.6, 18, 18, 6, 26, "bridge"));
  m.push(b(-18, 5.6, -8, 18, 6, -4, "bridge"));
  // Two opposing stair lanes: each rise is within the simulation's step-up limit.
  for (const x of [-14, 14]) for (let i = 0; i < 15; i++) {
    m.push(b(x - 2, 0, 6 + i * 0.8, x + 2, (i + 1) * 0.4, 6 + (i + 1) * 0.8, "bridge"));
  }
  // Structural pillars and wall-run lanes.
  for (const x of [-22, 22]) for (const z of [-22, 0, 22]) m.push(b(x - 0.5, 0, z - 0.5, x + 0.5, 5.6, z + 0.5, "booth"));
  m.push(b(-11, 0, -1, -3, 4.8, -0.6, "wall"), b(3, 0, 0.6, 11, 4.8, 1, "wall"));
  c(-9, -14, true); c(9, -14, true); c(-6, 10, false); c(6, 10, false);
  c(-23, 10, false); c(23, -10, false); c(0, 23, true);
  // Waist-high cover upstairs leaves room to circle and shoot across the courtyard.
  c(-22, -12, false, 6, 1.2); c(22, 12, false, 6, 1.2);
  c(-8, -22, true, 6, 1.2); c(8, 22, true, 6, 1.2);
  c(0, -6, true, 6, 1.2);
  return m;
}

// Foundry: two raised production decks joined across a central service trench.
export function buildFoundry(): Box[] {
  const m: Box[] = [b(-30, -1, -30, 30, 0, 30, "floor")];
  m.push(b(-31, 0, -31, 31, 12, -30, "wall"), b(-31, 0, 30, 31, 12, 31, "wall"),
    b(-31, 0, -30, -30, 12, 30, "wall"), b(30, 0, -30, 31, 12, 30, "wall"));
  // Open stairwells prevent the deck underside blocking ascent.
  for (const x of [-16, 16]) {
    const left = x < 0 ? -26 : 8, right = x < 0 ? -8 : 26;
    m.push(b(left, 3.6, -24, right, 4, -4, "bridge"), b(left, 3.6, 4, right, 4, 24, "bridge"),
      b(left, 3.6, -4, x - 2, 4, 4, "bridge"), b(x + 2, 3.6, -4, right, 4, 4, "bridge"));
  }
  for (const z of [-16, 16]) m.push(b(-8, 3.6, z - 2, 8, 4, z + 2, "bridge"));
  for (const x of [-16, 16]) for (let i = 0; i < 10; i++)
    m.push(b(x - 2, 0, -4 + i * 0.8, x + 2, (i + 1) * 0.4, -4 + (i + 1) * 0.8, "bridge"));
  // Tall machine towers: cover below, grapple anchors above.
  for (const x of [-22, 22]) for (const z of [-12, 12]) {
    m.push(b(x - 1.8, 4, z - 2.6, x + 1.8, 8, z + 2.6, "booth"));
    m.push(b(x - 2.1, 8, z - 2.9, x + 2.1, 8.4, z + 2.9, "bridge"));
  }
  for (const x of [-10, 10]) for (const z of [-6, 6]) m.push(b(x - 0.5, 0, z - 0.5, x + 0.5, 3.6, z + 0.5, "booth"));
  m.push(b(-3, 0, -9, -2.5, 5.5, 5, "wall"), b(2.5, 0, -5, 3, 5.5, 9, "wall"));
  for (const z of [-24, 24]) m.push(b(-4, 0, z - 1.2, 4, 1.4, z + 1.2, "container"));
  for (const x of [-12, 12]) for (const z of [-20, 20]) m.push(b(x - 2, 4, z - 0.6, x + 2, 5.1, z + 0.6, "container"));
  return m;
}

// Exoplanet: dusty frontier colony (~130 x 180 m) modelled on the Titanfall 2 map: rocky mesa on the
// west flank with a comms tower, two-storey hab blocks in the north, central ops building, twin
// silos with a rooftop catwalk in the east, a raised south-east terrace and the big U-shaped hangar.
function room(m: Box[], x1: number, z1: number, x2: number, z2: number, h = 7, y0 = 0) {
  const t = 0.5, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, d = 2, top = y0 + h;
  m.push(b(x1, y0, z1, cx - d, top, z1 + t, "booth"), b(cx + d, y0, z1, x2, top, z1 + t, "booth"));
  m.push(b(x1, y0, z2 - t, cx - d, top, z2, "booth"), b(cx + d, y0, z2 - t, x2, top, z2, "booth"));
  m.push(b(x1, y0, z1, x1 + t, top, cz - d, "booth"), b(x1, y0, cz + d, x1 + t, top, z2, "booth"));
  m.push(b(x2 - t, y0, z1, x2, top, cz - d, "booth"), b(x2 - t, y0, cz + d, x2, top, z2, "booth"));
  m.push(b(x1 - 0.3, top, z1 - 0.3, x2 + 0.3, top + 0.4, z2 + 0.3, "bridge"));
  // door lintels read as window/door frames from outside
  m.push(b(cx - d, top - 1.6, z1, cx + d, top, z1 + t, "booth"), b(cx - d, top - 1.6, z2 - t, cx + d, top, z2, "booth"));
}
/** Walkable stair ramp; each rise stays inside the pilot step-up limit. dir: +x, -x, +z, -z. */
function ramp(m: Box[], x: number, z: number, width: number, y0: number, y1: number, dir: "+x" | "-x" | "+z" | "-z", kind: Box["kind"] = "wall") {
  const n = Math.ceil((y1 - y0) / 0.4), run = 0.9, hw = width / 2;
  for (let i = 0; i < n; i++) {
    const top = Math.min(y1, y0 + (i + 1) * 0.4), a = i * run, c = (i + 1) * run;
    if (dir === "+x") m.push(b(x + a, y0, z - hw, x + c, top, z + hw, kind));
    else if (dir === "-x") m.push(b(x - c, y0, z - hw, x - a, top, z + hw, kind));
    else if (dir === "+z") m.push(b(x - hw, y0, z + a, x + hw, top, z + c, kind));
    else m.push(b(x - hw, y0, z - c, x + hw, top, z - a, kind));
  }
}
/** Two-storey hab block: hollow ground floor, mezzanine at y=4 reached by an inside stair. */
function hab(m: Box[], x1: number, z1: number, x2: number, z2: number) {
  room(m, x1, z1, x2, z2, 8);
  m.push(b(x1 + 0.5, 3.6, z1 + 0.5, x2 - 0.5, 4, (z1 + z2) / 2 - 1, "bridge"));
  ramp(m, x2 - 2, (z1 + z2) / 2 + 0.5, 2.5, 0, 4, "-x", "bridge");
}
function silo(m: Box[], x: number, z: number, h: number) {
  m.push(b(x - 4, 0, z - 4, x + 4, h, z + 4, "booth"), b(x - 3, 0, z - 5, x + 3, h, z + 5, "booth"), b(x - 5, 0, z - 3, x + 5, h, z + 3, "booth"));
  m.push(b(x - 5.2, h, z - 5.2, x + 5.2, h + 0.4, z + 5.2, "bridge"));
}
/** Playable half-extents of Shipment; players can never leave this rectangle. */
export const SHIPMENT_BOUNDS = { x: 19.4, z: 18.0 };
/** 1:1 layout of Shipment (MW 2019) from the overhead map: 4 centre container pairs, 4 edge pairs, vehicles and crates. */
export function buildShipment(): Box[] {
  const m: Box[] = [b(-22, -1, -21, 22, 0, 21, "floor")];
  const H = 2.6, c = (x0: number, z0: number, x1: number, z1: number, y0 = 0) => m.push(b(x0, y0, z0, x1, y0 + H, z1, "container"));
  // perimeter: stacked container walls (tall enough nothing gets over; movement is also clamped)
  const W = 40;
  m.push(b(-21, 0, -20.6, 21, W, -19.6, "container"), b(-21, 0, 19.6, 21, W, 20.6, "container"), b(-21, 0, -20.6, -20, W, 20.6, "container"), b(20, 0, -20.6, 21, W, 20.6, "container"));
  // north pair (E-W), south pair
  c(-3.6, -18.6, 3.6, -16); c(-3.6, -16, 3.6, -13.4);
  c(-3.6, 11.7, 3.6, 14.5); c(-3.6, 14.5, 3.6, 17.3);
  // centre four
  c(-9, -7.8, -1.6, -4.9); c(-9, -4.9, -1.6, -2);
  c(1.7, -8, 9.1, -5.2); c(1.7, -5.2, 9.1, -2.3);
  c(-9.5, 0.9, -2, 3.8); c(-9.5, 3.8, -2, 6.8);
  c(1.7, 1.3, 9.1, 4.1); c(1.7, 4.1, 9.1, 7);
  // west and east pairs (N-S)
  c(-19.6, -4.3, -16.9, 3.9); c(-16.9, -4.3, -14.2, 3.9);
  c(14.2, -4.3, 16.9, 2.9); c(16.9, -4.3, 19.6, 2.9);
  // vehicles and crates
  const v = (x: number, z: number, sx: number, sz: number, h = 1.5) => m.push(b(x - sx / 2, 0, z - sz / 2, x + sx / 2, h, z + sz / 2, "booth"));
  v(-8.8, -12.6, 1.8, 4.2); v(11.2, -13.8, 4.2, 1.8); v(14.8, 8, 1.8, 4.2); v(-13.8, 12.6, 1.8, 4.5);
  v(-13, -12.6, 1.2, 1.2, 1.2); v(-8.6, 17.4, 1.2, 1.2, 1.2); v(-7.2, 17.4, 1.2, 1.2, 1.2); v(5.9, 17.4, 1.2, 1.2, 1.2);
  return m;
}
const SHIPMENT_SPAWNS: Vec3[] = [
  { x: -16, y: 0, z: -15 }, { x: 16, y: 0, z: -16 }, { x: -16, y: 0, z: 16 }, { x: 16, y: 0, z: 15 },
  { x: 0, y: 0, z: -10 }, { x: 0, y: 0, z: 9 }, { x: -12, y: 0, z: -1 }, { x: 12, y: 0, z: -1 },
];
/** Keep players inside the Shipment play area. */
export function clampToShipment(f: { pos: Vec3; vel: Vec3 }) {
  const { x, z } = SHIPMENT_BOUNDS;
  if (f.pos.x < -x || f.pos.x > x) { f.pos.x = Math.max(-x, Math.min(x, f.pos.x)); f.vel.x = 0; }
  if (f.pos.z < -z || f.pos.z > z) { f.pos.z = Math.max(-z, Math.min(z, f.pos.z)); f.vel.z = 0; }
}
export function buildExoplanet(): Box[] {
  const m: Box[] = [b(-70, -1, -86, 62, 0, 94, "floor")];
  const H = 22;
  m.push(b(-71, 0, -87, 63, H, -86, "wall"), b(-71, 0, 94, 63, H, 95, "wall"), b(-71, 0, -86, -70, H, 94, "wall"), b(62, 0, -86, 63, H, 94, "wall"));
  // Cliffs carving the irregular outline, stepped so the rock faces look layered.
  m.push(b(-12, 0, -86, 62, H, -66, "wall"), b(-6, 0, -66, 62, 9, -62, "wall"), b(48, 0, -62, 62, H, -46, "wall"), b(52, 0, -46, 62, 10, -38, "wall"),
    b(-70, 0, 66, -50, H, 94, "wall"), b(-50, 0, 74, -40, 10, 94, "wall"), b(52, 0, 74, 62, H, 94, "wall"), b(44, 0, 84, 52, 9, 94, "wall"),
    b(-70, 0, -86, -58, H, -72, "wall"), b(-58, 0, -86, -48, 9, -78, "wall"));
  // West mesa (y=4) running most of the flank, with a higher rocky shelf and two ramps down to the colony.
  m.push(b(-70, 0, -60, -48, 4, 58, "wall"), b(-70, 4, -20, -60, 9, 10, "wall"));
  ramp(m, -48, -36, 6, 0, 4, "-x"); ramp(m, -48, 36, 6, 0, 4, "-x"); ramp(m, -60, -24, 4, 4, 9, "-z");
  for (const z of [-36, 36]) for (let i = 0; i < 10; i++) m.push(b(-48 + i * 0.9 - 0.9, 0, z - 3, -48 + i * 0.9, 4 - i * 0.4, z + 3, "wall"));
  // Comms tower on the shelf: tall mast, upper platform for snipers / grapple anchor.
  m.push(b(-66, 9, -6, -64, 26, -4, "booth"), b(-68, 18, -8, -62, 18.4, -2, "bridge"), b(-68, 26, -8, -62, 26.4, -2, "bridge"));
  // North hab complex: staggered two-storey blocks joined by a roof catwalk.
  hab(m, -30, -54, -12, -40); hab(m, -20, -38, -4, -24);
  m.push(b(-16, 8.4, -40.3, -14, 8.8, -37.7, "bridge"));
  room(m, 2, -50, 12, -34, 6); ramp(m, 13, -48, 3, 0, 6.4, "+z", "bridge");
  // North-east landing pad.
  m.push(b(26, 0, -56, 42, 0.8, -46, "bridge")); ramp(m, 34, -46, 8, 0, 0.8, "+z", "bridge");
  room(m, 32, -40, 48, -24, 7);
  // Central ops building (two storeys) with catwalks out to the hab roofs and the silos.
  hab(m, -2, -10, 20, 10);
  m.push(b(-4, 8.4, -24.5, -2, 8.8, -10, "bridge"), b(20, 8.4, -1, 32, 8.8, 1, "bridge"));
  // West cross-shaped barracks + annex.
  room(m, -38, 4, -18, 34, 8); m.push(b(-46, 0, 12, -38, 5, 26, "booth")); ramp(m, -42, 26, 4, 0, 5, "+z", "booth");
  // East twin silos joined by a high catwalk; maintenance stair on the north silo.
  silo(m, 40, 2, 13); silo(m, 36, 24, 15);
  m.push(b(37, 13.4, 6, 39, 13.8, 20, "bridge"), b(32, 8.4, -1, 35, 8.8, 1, "bridge"));
  // South-east raised terrace (y=2.4) with retaining wall and ramps.
  m.push(b(30, 0, 40, 52, 2.4, 74, "wall")); ramp(m, 30, 54, 6, 0, 2.4, "-x"); ramp(m, 44, 40, 6, 0, 2.4, "-z");
  room(m, 36, 56, 50, 68, 6, 2.4);
  // Big U-shaped hangar opening north, with a gantry across the mouth.
  m.push(b(-6, 0, 32, -4, 11, 62, "booth"), b(26, 0, 32, 28, 11, 62, "booth"), b(-6, 0, 60, 28, 11, 62, "booth"));
  m.push(b(-6, 11, 32, 28, 11.6, 62, "bridge"), b(-4, 0, 34, 0, 3, 40, "container"), b(4, 0, 42, 18, 4, 52, "booth"), b(-4, 7, 32, 26, 7.4, 34, "bridge"));
  ramp(m, -3, 54, 2, 0, 7, "-z", "bridge"); m.push(b(-4, 7, 32, -2, 7.4, 46, "bridge"));
  // Southern outbuildings.
  room(m, -28, 44, -16, 56, 5); room(m, 4, 70, 18, 82, 6);
  // Rock outcrops, crates, pipes.
  for (const [x, z, w, d, h] of [[-40, -40, 6, 8, 4], [24, -14, 5, 4, 3], [-4, -18, 6, 3, 2.5], [10, 22, 4, 4, 2], [-44, 50, 6, 6, 3], [30, 84, 6, 4, 3], [-34, 78, 5, 4, 4], [24, -60, 6, 2, 3], [-42, -66, 6, 6, 5], [52, -20, 5, 6, 4]] as const)
    m.push(b(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, "wall"));
  for (const [x, z] of [[-6, 20], [24, 30], [-40, -10], [14, -26], [-20, 64], [44, -8], [-10, 74], [20, 16]] as const) m.push(b(x - 2, 0, z - 1, x + 2, 1.4, z + 1, "container"));
  for (const [x, z] of [[-26, -14], [16, 60]] as const) m.push(b(x - 6, 0, z - 0.6, x + 6, 1.2, z + 0.6, "booth"));
  return m;
}

function mapBoxes(map: MapId) { return map === "shipment" ? buildShipment() : map === "exoplanet" ? buildExoplanet() : map === "classic" ? buildClassicStackyard() : map === "foundry" ? buildFoundry() : buildStackyard(); }

export type Input = { titan?: boolean; ability2?: boolean; aim?: boolean; fwd: number; right: number; jump: boolean; sprint?: boolean; slide?: boolean; grapple?: boolean; gadget?: boolean; fire: boolean; reload: boolean; weapon: number | null };

export type Fighter = {
  id: number; name: string; pos: Vec3; vel: Vec3; yaw: number; pitch: number;
  hp: number; alive: boolean; respawnAt: number; kills: number; deaths: number;
  grounded: boolean; jumpsLeft: number; jumpHeld: boolean;
  sprinting: boolean;
  sliding: boolean; slideHeld: boolean; slideUntil: number;
  grapple: Vec3 | null; grappleHeld: boolean; grappleUntil: number; grappleReadyAt: number;
  stimHeld: boolean; stimUntil: number; stimReadyAt: number;
  cloakUntil: number; scanUntil: number; cloaked?: boolean;
  titanId: TitanId; titanMeter: number; titan: TitanUnit | null; inTitan: boolean; titanHeld: boolean;
  titanAmmo: number; titanNextShot: number; titanReloadUntil: number;
  /** dash charges (fractional while recharging) and the active dash end time */
  titanDash: number; titanDashUntil: number; titanJumpHeld: boolean;
  /** chassis ability: cooldown end, active effect end, edge detection */
  titanAbilityReadyAt: number; titanAbilityUntil: number; titanAbilityHeld: boolean;
  /** second ability toggle (sword out / vortex up / long-range mode), its edge detection, vortex energy 0-1 and sword block */
  titanMode: boolean; titanModeHeld: boolean; titanEnergy: number; titanBlocking: boolean;
  wallNormal: Vec3 | null; wallTime: number;
  /** Audio counters: total shots fired, jumps and double jumps (sent in snapshots). */
  shots: number; jumps: number; dblJumps: number;
  /** Charge Rifle charge start (0 = idle); Archer lock target fighter id and progress 0-1; last weapon draw time */
  chargeStart: number; lockTarget: number | null; lockProgress: number; drawnAt: number;
  /** ledge mantles performed (audio counter) */
  mantles: number;
  /** rodeo: enemy fighter id whose titan we're riding, and when we climbed on */
  rodeo: number | null; rodeoAt: number;
  /** grapple latched onto a titan: fighter id that owns it, and whether it's our own (board) or an enemy's (rodeo) */
  grappleTitan: number | null;
  /** boarding animation start time (-1 idle) and where the pilot stood */
  embarkAt: number; embarkFrom: Vec3 | null;
  weapon: number; ammo: number[]; nextShot: number; reloadUntil: number; triggerHeld: boolean;
  recoil: RecoilState;
  loadout: Loadout; gadget: Gadget; skin?: string; attachments?: Attachments; admin?: boolean;
  // bot brain
  goal?: Vec3; thinkAt?: number;
  // online: remote players are drawn from network state, never simulated
  netId?: string; remote?: boolean; target?: Vec3;
  /** account id broadcast by signed-in remote players */
  uid?: string | undefined;
  /** online: damage this life received, keyed by attacker netId (victim-owned, reported on death) */
  dmgTaken?: Record<string, number>;
};

export type Hit = { t: number; from: Vec3; to: Vec3; byPlayer: boolean };
export type Rocket = { pos: Vec3; dir: Vec3; by: Fighter; weapon: number; remaining: number; homing?: Fighter };
export type Explosion = { t: number; pos: Vec3; radius: number };
export type Grenade = { pos: Vec3; vel: Vec3; by: Fighter; explodeAt: number };
export type Game = {
  time: number; boxes: Box[]; fighters: Fighter[]; tracers: Hit[];
  rockets: Rocket[]; explosions: Explosion[]; grenades: Grenade[];
  feed: { t: number; text: string; killer?: string; victim?: string; weapon?: string }[]; over: null | { winners: string[]; reason: string };
  hitMarkerAt: number; damageAt: number; spawns: Vec3[];
  /** last hit the local player landed: headshot, titan armor or normal body hit */
  lastHit: { t: number; kind: "head" | "titan" | "body" };
  mode: "bots" | "online";
  mapId: MapId;
  /** events for the network layer to send (online mode) */
  outbox: NetEvent[];
};
export type NetEvent =
  | { type: "hit"; target: string; dmg: number }
  | { type: "death"; killer: string | null; weapon: string; dmg?: Record<string, number> }
  | { type: "push"; target: string; x: number; y: number; z: number };

const SPAWNS: Vec3[] = [
  { x: -27, y: 0, z: -27 }, { x: 27, y: 0, z: -27 }, { x: -27, y: 0, z: 27 }, { x: 27, y: 0, z: 27 },
  { x: 0, y: 0, z: -14 }, { x: 0, y: 0, z: 14 },
  { x: -22, y: 6, z: -24 }, { x: 22, y: 6, z: 24 },
  { x: 0, y: 6, z: -22 }, { x: -8, y: 6, z: 22 },
];
const CLASSIC_SPAWNS: Vec3[] = [
  { x: -27, y: 0, z: -27 }, { x: 27, y: 0, z: -27 }, { x: -27, y: 0, z: 27 }, { x: 28, y: 0, z: 28 },
  { x: 0, y: 0, z: 26 }, { x: 0, y: 0, z: -26 }, { x: -26, y: 0, z: 0 }, { x: 26, y: 0, z: 0 },
  { x: 0, y: 4.4, z: -10.5 }, { x: 0, y: 0, z: 0 },
];

const BOT_NAMES = ["Rivet", "Kessler", "Spool", "Gantry", "Hex", "Tamsin", "Brace", "Quill", "Ozzy"];
const FOUNDRY_SPAWNS: Vec3[] = [
  { x: -27, y: 0, z: -27 }, { x: 27, y: 0, z: 27 }, { x: -27, y: 0, z: 27 }, { x: 27, y: 0, z: -27 },
  { x: 0, y: 0, z: -12 }, { x: 0, y: 0, z: 12 },
  { x: -16, y: 4, z: -22 }, { x: 16, y: 4, z: 22 }, { x: -16, y: 4, z: 22 }, { x: 16, y: 4, z: -22 },
];
const EXO_SPAWNS: Vec3[] = [
  { x: -36, y: 0, z: -60 }, { x: 20, y: 0, z: -40 }, { x: 54, y: 0, z: -30 }, { x: -58, y: 4, z: -40 },
  { x: 28, y: 0, z: 8 }, { x: -58, y: 4, z: 30 }, { x: 54, y: 0, z: 14 }, { x: -32, y: 0, z: 62 },
  { x: 40, y: 0, z: 80 }, { x: -6, y: 0, z: 86 }, { x: 4, y: 0, z: 4 }, { x: -28, y: 0, z: 20 },
];
function mapSpawns(map: MapId) { return map === "shipment" ? SHIPMENT_SPAWNS : map === "exoplanet" ? EXO_SPAWNS : map === "classic" ? CLASSIC_SPAWNS : map === "foundry" ? FOUNDRY_SPAWNS : SPAWNS; }

function newFighter(id: number, name: string): Fighter {
  return {
    id, name, pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0,
    hp: 100, alive: true, respawnAt: 0, kills: 0, deaths: 0, grounded: false, jumpsLeft: 1, jumpHeld: false, sprinting: false,
    sliding: false, slideHeld: false, slideUntil: 0,
    gadget: "grapple", grapple: null, grappleHeld: false, grappleUntil: 0, grappleReadyAt: 0,
    stimHeld: false, stimUntil: 0, stimReadyAt: 0, cloakUntil: 0, scanUntil: 0,
    wallNormal: null, wallTime: 0, shots: 0, jumps: 0, dblJumps: 0, chargeStart: 0, lockTarget: null, lockProgress: 0, drawnAt: -1, mantles: 0, rodeo: null, rodeoAt: 0, grappleTitan: null, embarkAt: -1, embarkFrom: null, weapon: 0, loadout: { ...DEFAULT_LOADOUT }, ammo: WEAPONS.map((w) => w.mag), nextShot: 0, reloadUntil: 0, triggerHeld: false,
    recoil: freshRecoil(),
    titanId: "ion", titanMeter: 0, titan: null, inTitan: false, titanHeld: false, titanAmmo: 0, titanNextShot: 0, titanReloadUntil: 0, titanDash: 3, titanDashUntil: 0, titanJumpHeld: false, titanAbilityReadyAt: 0, titanAbilityUntil: 0, titanAbilityHeld: false, titanMode: false, titanModeHeld: false, titanEnergy: 1, titanBlocking: false,
  };
}

/** Effective weapon stats for this fighter (attachments applied). */
export function weaponStats(f: Fighter, id: number) {
  const w = WEAPONS[id];
  return w ? applyAttachments(w, f.attachments?.[id], f.admin) : undefined;
}
export function equipAttachments(f: Fighter, att: Attachments, admin = false) {
  f.attachments = att; f.admin = admin; f.ammo = WEAPONS.map((_, i) => weaponStats(f, i)!.mag);
}
export function createGame(mode: Game["mode"] = "bots", name = "You", loadout: Loadout = DEFAULT_LOADOUT, gadget: Gadget = "grapple", mapId: MapId = "exoplanet"): Game {
  const g: Game = {
    time: 0, boxes: mapBoxes(mapId), fighters: [], tracers: [], rockets: [], explosions: [], grenades: [], feed: [], over: null,
    hitMarkerAt: -1, damageAt: -1, lastHit: { t: -1, kind: "body" }, spawns: mapSpawns(mapId), mode, mapId, outbox: [],
  };
  g.fighters.push(newFighter(0, name));
  const player = g.fighters[0];
  if (player) { player.loadout = normalizeLoadout(loadout); player.weapon = player.loadout.primary; equipGadget(player, gadget); }
  if (mode === "bots") for (let i = 0; i < TUNING.BOT_COUNT; i++) {
    const f = newFighter(i + 1, BOT_NAMES[i] ?? `Bot ${i}`);
    f.weapon = i % WEAPONS.length;
    if (f.weapon === 2) f.loadout.primary = 2;
    g.fighters.push(f);
  }
  g.fighters.forEach((f) => spawn(g, f));
  return g;
}

/** Apply a shared round map before any player respawns. Equipment survives, combat state does not. */
export function resetRound(g: Game, mapId: MapId) {
  g.mapId = mapId;
  g.boxes = mapBoxes(mapId);
  g.spawns = mapSpawns(mapId);
  g.time = 0; g.over = null; g.feed = []; g.tracers = []; g.rockets = []; g.explosions = []; g.grenades = []; g.outbox = [];
  g.hitMarkerAt = -1; g.damageAt = -1;
  for (const f of g.fighters) {
    f.titan = null; f.inTitan = false; f.titanMeter = 0;
    f.kills = 0; f.deaths = 0; f.stimReadyAt = 0; f.nextShot = 0; f.triggerHeld = false;
    f.jumpHeld = false; f.jumpsLeft = 1; f.grounded = false; f.wallTime = 0; delete f.goal; f.thinkAt = 0;
    if (f.remote) { f.alive = false; delete f.target; }
    else { f.weapon = f.loadout.primary; spawn(g, f); }
  }
}

/** Adds or updates a remote player from a network snapshot. */
export function upsertRemote(g: Game, s: { id: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number; alive: boolean; k: number; d: number; w: number; sliding?: boolean; s?: string; u?: string; ck?: boolean; it?: boolean; tt?: string; tx?: number; ty?: number; tz?: number; tyaw?: number; th?: number; td?: number; ta?: number; tm?: boolean; tb?: boolean; dm?: boolean; eb?: number; ro?: boolean; sc?: number; jc?: number; dj?: number }) {
  let f = g.fighters.find((o) => o.netId === s.id);
  if (!f) {
    f = newFighter(1000 + g.fighters.length, s.n); f.netId = s.id; f.remote = true;
    f.pos = { x: s.x, y: s.y, z: s.z }; g.fighters.push(f);
  }
  if (!f.alive && s.alive) f.pos = { x: s.x, y: s.y, z: s.z }; // respawn: snap
  f.name = s.n; f.target = { x: s.x, y: s.y, z: s.z }; f.yaw = s.yaw; f.pitch = s.pitch;
  f.alive = s.alive; f.kills = s.k; f.deaths = s.d; f.weapon = WEAPONS[s.w] ? s.w : 0;
  f.sliding = s.sliding === true;
  if (typeof s.sc === "number") {
    // remote shot fired: draw a tracer from their eye along their aim to the first wall
    if (s.sc > f.shots && f.alive && s.alive && WEAPONS[f.weapon] && !WEAPONS[f.weapon]!.melee && !WEAPONS[f.weapon]!.rocket) {
      const o = { x: s.x, y: s.y + (s.it ? TUNING.TITAN_EYE : TUNING.EYE), z: s.z }, d = aimDir(f);
      const t = rayWorld(g, o, d, 160);
      g.tracers.push({ t: g.time, from: { x: o.x, y: o.y - 0.15, z: o.z }, to: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }, byPlayer: false });
    }
    f.shots = s.sc;
  } if (typeof s.jc === "number") f.jumps = s.jc; if (typeof s.dj === "number") f.dblJumps = s.dj;
  f.cloaked = s.ck === true;
  f.titanId = normalizeTitan(s.tt);
  const wasIn = f.inTitan; f.inTitan = s.it === true;
  if (f.inTitan && !wasIn) { const left = Math.max(0, Math.min(TUNING.TITAN_EMBARK_TIME, Number(s.eb) || 0)); f.embarkAt = left > 0 ? g.time - (TUNING.TITAN_EMBARK_TIME - left) : -1; }
  f.rodeo = s.ro ? -1 : null;
  f.titanAbilityUntil = g.time + Math.max(0, Math.min(5, Number(s.ta) || 0));
  f.titanMode = f.inTitan && s.tm === true; f.titanBlocking = f.titanMode && s.tb === true;
  if (typeof s.tx === "number" && typeof s.ty === "number" && typeof s.tz === "number") {
    const landAt = g.time + Math.max(0, Math.min(TUNING.TITAN_DROP_TIME, Number(s.td) || 0));
    f.titan = { pos: { x: s.tx, y: s.ty, z: s.tz }, yaw: Number(s.tyaw) || 0, hp: Number(s.th) || 0, landAt: f.titan && f.titan.landAt <= landAt ? f.titan.landAt : landAt, doomed: s.dm === true };
  } else f.titan = null;
  if (typeof s.s === "string") f.skin = s.s.slice(0, 16);
  f.uid = typeof s.u === "string" && /^[0-9a-f-]{36}$/.test(s.u) ? s.u : undefined;
}

export function removeRemote(g: Game, netId: string) {
  g.fighters = g.fighters.filter((f) => f.netId !== netId);
}

/** Local player took a hit from a remote shooter (shooter decides). */
export function applyRemoteHit(g: Game, attackerNetId: string, dmg: number) {
  const me = g.fighters[0]!;
  const by = g.fighters.find((f) => f.netId === attackerNetId);
  if (!by || g.over) return;
  damage(g, me, by, Math.min(dmg, me.inTitan ? 400 : 200));
}

/** Local player was knocked back by a remote player's impulse grenade. */
export function applyRemotePush(g: Game, v: Vec3) {
  const me = g.fighters[0]!; if (!me.alive || g.over) return;
  const c = (n: number) => Math.max(-40, Math.min(40, Number(n) || 0));
  pushFighter(me, { x: c(v.x), y: c(v.y), z: c(v.z) });
}
function pushFighter(f: Fighter, v: Vec3) {
  f.vel.x += v.x; f.vel.y += v.y; f.vel.z += v.z; capMovementSpeed(f);
  f.grounded = false; f.wallNormal = null; f.wallTime = 0; f.grapple = null;
}

/** Killing someone restores some of the killer's health. */
export function healOnKill(f: Fighter) { if (f.alive) f.hp = Math.min(100, f.hp + TUNING.KILL_HEAL); }
export function buildTitanOnKill(f: Fighter) { if (!f.titan) f.titanMeter = Math.min(100, f.titanMeter + TUNING.TITAN_KILL_BONUS); }

/** Titan meter full: drop the equipped titan a few metres ahead onto the surface below. */
export function callTitan(g: Game, f: Fighter) {
  if (f.titan || f.titanMeter < 100 || !f.alive) return false;
  const T = TUNING, spec = titanById(f.titanId);
  const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
  const fits = (x: number, z: number, y: number) => !g.boxes.some((b) => x + T.TITAN_RADIUS > b.min.x && x - T.TITAN_RADIUS < b.max.x && z + T.TITAN_RADIUS > b.min.z && z - T.TITAN_RADIUS < b.max.z && y + T.TITAN_HEIGHT > b.min.y && y < b.max.y);
  const groundAt = (x: number, z: number, top: number) => Math.max(0, ...g.boxes.filter((b) => x > b.min.x - T.TITAN_RADIUS && x < b.max.x + T.TITAN_RADIUS && z > b.min.z - T.TITAN_RADIUS && z < b.max.z + T.TITAN_RADIUS && b.max.y <= top + 0.5).map((b) => b.max.y));
  let pos: Vec3 = { x: f.pos.x, y: groundAt(f.pos.x, f.pos.z, f.pos.y), z: f.pos.z };
  for (const d of [8, 6, 4, 2]) {
    const x = f.pos.x + fx * d, z = f.pos.z + fz * d, y = groundAt(x, z, f.pos.y);
    if (fits(x, z, y)) { pos = { x, y, z }; break; }
  }
  f.titan = { pos, yaw: f.yaw, hp: spec.hp, landAt: g.time + T.TITAN_DROP_TIME };
  f.titanMeter = 0;
  g.feed.push({ t: g.time, text: `${f.name} called in ${spec.name}` });
  return true;
}
export function canEmbark(g: Game, f: Fighter) {
  return !!f.titan && !f.inTitan && f.alive && g.time >= f.titan.landAt && Math.hypot(f.pos.x - f.titan.pos.x, f.pos.z - f.titan.pos.z) <= TUNING.TITAN_EMBARK_DIST && Math.abs(f.pos.y - f.titan.pos.y) < TUNING.TITAN_HEIGHT + 1;
}
export function embark(g: Game, f: Fighter) {
  if (!canEmbark(g, f) || !f.titan) return false;
  f.embarkAt = g.time; f.embarkFrom = { ...f.pos }; f.grappleTitan = null;
  f.inTitan = true; f.pos = { ...f.titan.pos }; f.yaw = f.titan.yaw; f.vel = { x: 0, y: 0, z: 0 };
  f.grapple = null; f.sliding = false; f.wallNormal = null; f.sprinting = false; f.cloakUntil = 0;
  const w = titanById(f.titanId).weapon; f.titanDash = TUNING.TITAN_DASH_CHARGES; f.titanAmmo = w.mag; f.titanReloadUntil = 0; f.titanNextShot = g.time + 0.5; f.titanAbilityUntil = 0; f.titanMode = false; f.titanBlocking = false;
  return true;
}
export function disembark(f: Fighter) {
  if (!f.inTitan || !f.titan) return;
  f.titanMode = false; f.titanBlocking = false;
  f.inTitan = false; f.titan.pos = { ...f.pos }; f.titan.yaw = f.yaw; f.titan.home = { ...f.pos }; f.titan.goal = null;
  f.pos = { x: f.pos.x, y: f.pos.y + TUNING.TITAN_HEIGHT + 0.1, z: f.pos.z };
  f.vel = { x: 0, y: TUNING.JUMP_V, z: 0 }; f.grounded = false; f.jumpsLeft = 1;
}
/** Titan health hits zero: the pilot is ejected high into the air, unhurt. */
function destroyTitan(g: Game, f: Fighter, by: Fighter | null) {
  const name = titanById(f.titanId).name;
  f.inTitan = false; f.titan = null; f.titanMeter = 0; f.titanMode = false; f.titanBlocking = false;
  f.vel = { x: 0, y: TUNING.TITAN_EJECT_V, z: 0 }; f.pos.y += TUNING.TITAN_HEIGHT; f.grounded = false; f.jumpsLeft = 1;
  g.feed.push({ t: g.time, text: by && by !== f ? `${by.name} destroyed ${f.name}'s ${name}` : `${f.name}'s ${name} was destroyed` });
}
export const titanWeapon = (f: Fighter) => f.titanMode && f.titanId === "ronin" ? TITAN_SWORD : f.titanMode && f.titanId === "legion" ? LONG_RANGE_CANNON : titanById(f.titanId).weapon;
export const titanAbilityActive = (g: Game, f: Fighter) => f.inTitan && g.time < f.titanAbilityUntil;
/** Damage multiplier on a piloted titan: Gun Shield cuts it, Phase Dash ignores it. */
export function titanDamageScale(g: Game, f: Fighter) {
  if (f.inTitan && f.titanMode && f.titanId === "ion") return 0;
  if (f.inTitan && f.titanBlocking && f.titanId === "ronin") return titanAbilityActive(g, f) ? 0 : SWORD_BLOCK_SCALE;
  if (!titanAbilityActive(g, f)) return 1;
  return f.titanId === "legion" ? TITAN_SHIELD_SCALE : f.titanId === "ronin" ? 0 : 1;
}

/** A remote player announced their death. */
export function applyRemoteDeath(g: Game, victimNetId: string, killerNetId: string | null, weapon: string, myNetId: string) {
  const v = g.fighters.find((f) => f.netId === victimNetId);
  const k = killerNetId === myNetId ? g.fighters[0] : g.fighters.find((f) => f.netId === killerNetId);
  if (v) v.alive = false;
  if (killerNetId === myNetId && !g.over) { g.fighters[0]!.kills++; healOnKill(g.fighters[0]!); buildTitanOnKill(g.fighters[0]!); }
  g.feed.push({ t: g.time, text: k ? `${k.name} ⟶ ${v?.name ?? "?"} (${weapon})` : `${v?.name ?? "?"} fell`, ...(k ? { killer: k.name, victim: v?.name ?? "?", weapon } : {}) });
}

function dist2(a: Vec3, c: Vec3) { return (a.x - c.x) ** 2 + (a.y - c.y) ** 2 + (a.z - c.z) ** 2; }

export function spawn(g: Game, f: Fighter) {
  // pick the spawn furthest from living enemies
  let best: Vec3 = g.spawns[0]!, bestD = -1;
  for (const s of g.spawns) {
    let d = Infinity;
    for (const o of g.fighters) if (o !== f && o.alive) d = Math.min(d, dist2(o.pos, s));
    d += Math.random() * 40;
    if (d > bestD) { bestD = d; best = s; }
  }
  f.pos = { ...best }; f.vel = { x: 0, y: 0, z: 0 }; f.hp = 100; f.alive = true;
  f.ammo = WEAPONS.map((_, i) => weaponStats(f, i)!.mag); f.reloadUntil = 0; f.wallNormal = null;
  f.recoil = freshRecoil();
  f.sliding = false; f.slideHeld = false; f.slideUntil = 0;
  f.sprinting = false;
  f.grapple = null; f.grappleHeld = false; f.grappleReadyAt = 0;
  f.stimHeld = false; f.stimUntil = 0; f.cloakUntil = 0; f.scanUntil = 0;
  f.chargeStart = 0; f.lockTarget = null; f.lockProgress = 0; f.rodeo = null; f.grappleTitan = null; f.embarkAt = -1;
  if (f.inTitan) { f.inTitan = false; f.titan = null; }
  f.yaw = Math.atan2(best.x, best.z); // face map center
}

export function fighterHeight(f: Fighter) { return f.inTitan ? TUNING.TITAN_HEIGHT : f.sliding ? TUNING.SLIDE_HEIGHT : TUNING.HEIGHT; }
export function fighterRadius(f: Fighter) { return f.inTitan ? TUNING.TITAN_RADIUS : TUNING.RADIUS; }

function overlaps(p: Vec3, bx: Box, height = TUNING.HEIGHT, r = TUNING.RADIUS) {
  return p.x + r > bx.min.x && p.x - r < bx.max.x && p.z + r > bx.min.z && p.z - r < bx.max.z &&
    p.y + height > bx.min.y && p.y < bx.max.y;
}

/** Moves along one axis and resolves collisions. Returns collision normal sign (0 if none). */
function moveAxis(g: Game, f: Fighter, axis: "x" | "y" | "z", d: number): number {
  f.pos[axis] += d;
  let hit = 0;
  for (const bx of g.boxes) {
    if (!overlaps(f.pos, bx, fighterHeight(f), fighterRadius(f))) continue;
    // step-up for small ledges when moving horizontally (titans step over low cover)
    if (axis !== "y" && bx.max.y - f.pos.y <= (f.inTitan ? 1.3 : 0.45) && f.grounded) {
      const old = f.pos.y; f.pos.y = bx.max.y;
      if (g.boxes.some((o) => overlaps(f.pos, o, fighterHeight(f), fighterRadius(f)))) f.pos.y = old; else continue;
    }
    const r = axis === "y" ? 0 : fighterRadius(f);
    if (d > 0) { f.pos[axis] = bx.min[axis] - (axis === "y" ? fighterHeight(f) : r) - 1e-4; hit = -1; }
    else { f.pos[axis] = bx.max[axis] + r + 1e-4; hit = 1; }
  }
  return hit;
}

export function stepFighter(g: Game, f: Fighter, inp: Input, dt: number) {
  const T = TUNING;
  const titanPressed = !!inp.titan && !f.titanHeld; f.titanHeld = !!inp.titan;
  if (f.alive && !f.titan) f.titanMeter = Math.min(100, f.titanMeter + dt * 100 / T.TITAN_BUILD_TIME);
  if (f.alive && titanPressed) {
    if (f.inTitan && f.titan?.doomed) destroyTitan(g, f, null);
    else if (f.inTitan) { if (!embarking(g, f)) disembark(f); }
    else if (canEmbark(g, f)) embark(g, f);
    else if (!f.titan) callTitan(g, f);
  }
  if (f.inTitan) {
    if (embarking(g, f)) { f.vel = { x: 0, y: 0, z: 0 }; return; }
    stepTitan(g, f, inp, dt); return;
  }
  if (f.rodeo !== null && stepRodeo(g, f, inp)) return;
  const gadgetHeld = !!(inp.gadget ?? inp.grapple);
  const stimPressed = gadgetHeld && !f.stimHeld; f.stimHeld = gadgetHeld;
  if (f.alive && f.gadget === "stim" && stimPressed && g.time >= f.stimReadyAt) {
    f.hp = 100;
    f.stimUntil = g.time + T.STIM_DURATION;
    f.stimReadyAt = g.time + T.STIM_COOLDOWN;
  }
  // cloak, scanner and impulse grenade reuse the stim cooldown timer
  else if (f.alive && stimPressed && g.time >= f.stimReadyAt) {
    if (f.gadget === "cloak") { f.cloakUntil = g.time + T.CLOAK_DURATION; f.stimReadyAt = g.time + T.CLOAK_COOLDOWN; }
    else if (f.gadget === "scanner") { f.scanUntil = g.time + T.SCAN_DURATION; f.stimReadyAt = g.time + T.SCAN_COOLDOWN; }
    else if (f.gadget === "impulse") { throwGrenade(g, f); f.stimReadyAt = g.time + T.NADE_COOLDOWN; }
  }
  f.sprinting = f.alive && !!inp.sprint && inp.fwd > 0 && !inp.slide;
  const walkSpeed = (f.sprinting ? T.SPRINT_SPEED : T.WALK_SPEED) * (f.gadget === "stim" && g.time < f.stimUntil ? T.STIM_SPEED_MULTIPLIER : 1);
  if (inp.weapon !== null && inp.weapon !== f.weapon && Object.values(f.loadout).includes(inp.weapon) && WEAPONS[inp.weapon]) { f.weapon = inp.weapon; f.reloadUntil = 0; f.nextShot = g.time + 0.25; f.recoil = freshRecoil(); f.drawnAt = g.time; f.chargeStart = 0; f.lockProgress = 0; f.lockTarget = null; }
  const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  // forward = -z rotated by yaw
  let wx = -sy * inp.fwd + cy * inp.right, wz = -cy * inp.fwd - sy * inp.right;
  const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }

  const hs = Math.hypot(f.vel.x, f.vel.z);
  const slidePressed = !!inp.slide && !f.slideHeld;
  f.slideHeld = !!inp.slide;
  const canStand = () => !g.boxes.some((bx) => overlaps(f.pos, bx));
  if (f.sliding && (!inp.slide || g.time >= f.slideUntil || !f.grounded) && canStand()) f.sliding = false;
  if (slidePressed && !f.sliding && f.grounded && hs >= T.SLIDE_MIN_SPEED) {
    f.sliding = true; f.slideUntil = g.time + T.SLIDE_DURATION;
    const boost = Math.min(T.SLIDE_BOOST, T.MAX_SPEED / hs);
    f.vel.x *= boost; f.vel.z *= boost;
  }
  if (f.sliding && f.grounded) {
    const drag = Math.exp(-T.SLIDE_DRAG * dt);
    f.vel.x *= drag; f.vel.z *= drag;
  } else if (f.grounded) {
    const tx = wx * walkSpeed, tz = wz * walkSpeed;
    if (hs > walkSpeed + 0.5) {
      // Carry slide and wall-run momentum, including after releasing movement.
      const k = Math.exp(-T.MOMENTUM_DRAG * dt); f.vel.x = f.vel.x * k + tx * (1 - k); f.vel.z = f.vel.z * k + tz * (1 - k);
    } else {
      const k = 1 - Math.exp(-T.GROUND_DRAG * dt);
      f.vel.x += (tx - f.vel.x) * k; f.vel.z += (tz - f.vel.z) * k;
    }
  } else {
    f.vel.x += wx * T.AIR_ACCEL * dt; f.vel.z += wz * T.AIR_ACCEL * dt;
    const s = Math.hypot(f.vel.x, f.vel.z), cap = Math.max(walkSpeed, hs);
    if (s > cap) { f.vel.x *= cap / s; f.vel.z *= cap / s; }
  }

  // jumping
  const pressed = inp.jump && !f.jumpHeld; f.jumpHeld = inp.jump;
  if (pressed) {
    if (f.grounded && (!f.sliding || canStand())) { f.sliding = false; f.vel.y = T.JUMP_V; f.grounded = false; f.jumps++; }
    else if (f.wallNormal) {
      const n = f.wallNormal;
      f.vel.x = f.vel.x * T.WALLRUN_BOOST + n.x * T.WALLJUMP_OUT; f.vel.z = f.vel.z * T.WALLRUN_BOOST + n.z * T.WALLJUMP_OUT;
      f.vel.y = T.WALLJUMP_UP; f.wallNormal = null; f.jumpsLeft = 1; f.wallTime = -0.3; f.jumps++;
    } else if (f.jumpsLeft > 0) {
      f.jumpsLeft--; f.vel.y = T.DOUBLE_JUMP_V; f.dblJumps++;
      if (wl > 0) { const s = Math.max(Math.hypot(f.vel.x, f.vel.z), walkSpeed); f.vel.x = wx * s; f.vel.z = wz * s; }
    }
  }

  // grapple: press to latch onto geometry in the crosshair, hold to be pulled toward it
  const grappleActive = f.gadget === "grapple" && gadgetHeld;
  const grapplePressed = grappleActive && !f.grappleHeld; f.grappleHeld = grappleActive;
  if (grapplePressed && !f.grapple && g.time >= f.grappleReadyAt) {
    const o = eye(f), d = aimDir(f), t = rayWorld(g, o, d, T.GRAPPLE_RANGE);
    const hit = grappleFighter(g, f, o, d, t);
    if (hit && hit.kind === "pilot") {
      // yank the other pilot toward us; remote players apply it through a shooter-owned push
      const e = hit.f, dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, dl = Math.hypot(dx, dz) || 1;
      const v = { x: dx / dl * T.GRAPPLE_YANK, y: 6, z: dz / dl * T.GRAPPLE_YANK };
      if (e.remote) { if (f.id === 0 && e.netId) g.outbox.push({ type: "push", target: e.netId, x: v.x, y: v.y, z: v.z }); }
      else pushFighter(e, v);
      f.grapple = hit.at; f.grappleUntil = g.time + 0.25; f.grappleTitan = -2; // -2: rope flash only, no self-pull
    } else if (hit) {
      f.grapple = hit.at; f.grappleTitan = hit.f.id; f.grappleUntil = g.time + T.GRAPPLE_MAX_TIME; f.sliding = false;
    } else if (t < T.GRAPPLE_RANGE) {
      f.grapple = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t }; f.grappleTitan = null;
      f.grappleUntil = g.time + T.GRAPPLE_MAX_TIME; f.sliding = false;
    }
  }
  if (f.grapple && f.grappleTitan !== null && f.grappleTitan >= 0) {
    // titan anchors follow the titan; reaching our own boards it, reaching an enemy's starts a rodeo
    const e = g.fighters.find((o) => o.id === f.grappleTitan);
    const own = e === f, body = !e ? null : own ? (e.titan && !e.inTitan ? e.titan.pos : null) : e.alive && e.inTitan ? e.pos : null;
    if (!body) { f.grapple = null; f.grappleTitan = null; }
    else {
      f.grapple = { x: body.x, y: body.y + T.TITAN_HEIGHT * (own ? 0.55 : 0.9), z: body.z };
      const near = Math.hypot(f.pos.x - body.x, f.pos.z - body.z) < T.TITAN_RADIUS + 1.4;
      if (own && canEmbark(g, f) && near) { embark(g, f); return; }
      if (!own && e && near && f.pos.y > body.y + T.TITAN_HEIGHT * 0.5) {
        f.grapple = null; f.grappleTitan = null; f.grappleReadyAt = g.time + T.GRAPPLE_COOLDOWN;
        f.rodeo = e.id; f.rodeoAt = g.time; f.sliding = false; f.wallNormal = null;
        return;
      }
    }
  }
  if (f.grapple) {
    const o = eye(f), a = f.grapple;
    const dx = a.x - o.x, dy = a.y - o.y, dz = a.z - o.z, dl = Math.hypot(dx, dy, dz) || 1;
    if (!grappleActive || (f.grappleTitan === null && dl < T.GRAPPLE_RELEASE_DIST) || g.time >= f.grappleUntil) {
      f.grapple = null; f.grappleTitan = null; f.grappleReadyAt = g.time + T.GRAPPLE_COOLDOWN; f.jumpsLeft = Math.max(f.jumpsLeft, 1);
    } else if (f.grappleTitan !== -2) {
      f.vel.x += dx / dl * T.GRAPPLE_PULL * dt; f.vel.y += dy / dl * T.GRAPPLE_PULL * dt; f.vel.z += dz / dl * T.GRAPPLE_PULL * dt;
      f.vel.y += T.GRAVITY * (1 - T.GRAPPLE_GRAVITY_SCALE) * dt; // partially cancel gravity below
      const sp = Math.hypot(f.vel.x, f.vel.y, f.vel.z);
      if (sp > T.GRAPPLE_MAX_SPEED) { const k = T.GRAPPLE_MAX_SPEED / sp; f.vel.x *= k; f.vel.y *= k; f.vel.z *= k; }
      f.grounded = false;
    }
  }

  // gravity (reduced while wall running)
  const wallRunning = !!f.wallNormal && f.wallTime < T.WALLRUN_MAX_TIME;
  if (wallRunning) { f.vel.y = Math.max(f.vel.y - T.WALLRUN_GRAVITY * dt, -1); f.wallTime += dt; }
  else f.vel.y -= T.GRAVITY * dt;

  capMovementSpeed(f);

  // integrate
  const hx = moveAxis(g, f, "x", f.vel.x * dt);
  const hz = moveAxis(g, f, "z", f.vel.z * dt);
  const prevVy = f.vel.y, wasGrounded = f.grounded;
  const hy = moveAxis(g, f, "y", f.vel.y * dt);
  f.grounded = hy === 1 && prevVy <= 0;
  if (hy !== 0) f.vel.y = 0;
  if (f.grounded) { f.jumpsLeft = 1; f.wallNormal = null; f.wallTime = 0; }
  // slide-hop: landing with slide held drops straight back into a slide, keeping speed (no extra boost)
  if (f.grounded && !wasGrounded && inp.slide && !f.sliding && Math.hypot(f.vel.x, f.vel.z) >= T.SLIDE_MIN_SPEED) { f.sliding = true; f.slideUntil = g.time + T.SLIDE_DURATION; }
  const mantled = !f.grounded && (hx || hz) && inp.fwd > 0 && f.vel.y < 6 && tryMantle(g, f, hx, hz);
  if (!mantled && f.rodeo === null) tryRodeo(g, f);

  // wall detection: airborne, moving fast, side contact
  if (!f.grounded && !mantled) {
    let n: Vec3 | null = null;
    if (hx) { n = { x: hx, y: 0, z: 0 }; f.vel.x = 0; }
    else if (hz) { n = { x: 0, y: 0, z: hz }; f.vel.z = 0; }
    else if (f.wallNormal) {
      // still touching? probe toward wall
      const p = { x: f.pos.x - f.wallNormal.x * 0.1, y: f.pos.y, z: f.pos.z - f.wallNormal.z * 0.1 };
      if (g.boxes.some((bx) => overlaps(p, bx))) n = f.wallNormal;
    }
    const along = Math.hypot(f.vel.x, f.vel.z);
    if (n && along >= T.WALLRUN_MIN_SPEED * 0.6 && f.wallTime >= 0) {
      if (!f.wallNormal) { f.vel.y = Math.max(f.vel.y, 1.5); }
      f.wallNormal = n;
      // preserve momentum along the wall
      const sp = Math.min(T.MAX_SPEED, Math.max(along, hs));
      const dx = f.vel.x / (along || 1), dz = f.vel.z / (along || 1);
      f.vel.x = dx * sp; f.vel.z = dz * sp;
    } else if (!n) { f.wallNormal = null; if (f.wallTime < 0) f.wallTime = Math.min(0, f.wallTime + dt); }
    else f.wallNormal = null;
  }
  if (g.mapId === "shipment") clampToShipment(f);
  if (f.pos.y < -20) killFighter(g, f, null);

  // weapons
  const w = weaponStats(f, f.weapon);
  if (!w) return;
  recoverRecoil(f.recoil, g.time, dt, w.rpm);
  if (w.melee) {
    const swing = inp.fire && !f.triggerHeld;
    f.triggerHeld = inp.fire;
    if (swing && g.time >= f.nextShot) { f.nextShot = g.time + 60 / w.rpm; fire(g, f, w); }
    return;
  }
  if (f.reloadUntil && g.time >= f.reloadUntil) { f.ammo[f.weapon] = w.mag; f.reloadUntil = 0; }
  if (inp.reload && !f.reloadUntil && f.ammo[f.weapon]! < w.mag) f.reloadUntil = g.time + w.reload;
  if (w.charge) {
    // hold to charge; the beam fires once fully charged, releasing early vents the charge
    if (inp.fire && !f.reloadUntil && g.time >= f.nextShot && (f.ammo[f.weapon] ?? 0) > 0) {
      if (!f.chargeStart && !f.triggerHeld) f.chargeStart = g.time;
      if (f.chargeStart && g.time - f.chargeStart >= T.CHARGE_TIME) {
        f.chargeStart = 0; f.ammo[f.weapon] = (f.ammo[f.weapon] ?? 0) - 1; f.nextShot = g.time + 60 / w.rpm; fire(g, f, w); kickRecoil(f.recoil, f.weapon, g.time, w.recoilMul);
        if (f.ammo[f.weapon]! <= 0) f.reloadUntil = g.time + w.reload;
      }
    } else f.chargeStart = 0;
    f.triggerHeld = inp.fire;
    return;
  }
  if (w.lock) updateLock(g, f, !!inp.aim && !f.reloadUntil, dt);
  const canFire = inp.fire && (w.auto || !f.triggerHeld) && (!w.lock || f.lockProgress >= 1);
  f.triggerHeld = inp.fire;
  if (canFire && !f.reloadUntil && g.time >= f.nextShot) {
    if (f.ammo[f.weapon]! <= 0) f.reloadUntil = g.time + w.reload;
    else { f.ammo[f.weapon] = (f.ammo[f.weapon] ?? 0) - 1; f.nextShot = g.time + 60 / w.rpm; fire(g, f, w); kickRecoil(f.recoil, f.weapon, g.time, w.recoilMul); if (f.ammo[f.weapon]! <= 0) f.reloadUntil = g.time + w.reload; }
  }
}

/** Piloting a titan: slow heavy walk, no jumps, wall-runs or gadgets; fires the chassis weapon. */
function stepTitan(g: Game, f: Fighter, inp: Input, dt: number) {
  const spec = titanById(f.titanId);
  // second ability: E toggles sword / vortex / long-range mode
  const modePressed = !!inp.ability2 && !f.titanModeHeld; f.titanModeHeld = !!inp.ability2;
  if (modePressed && (f.titanMode || spec.id !== "ion" || f.titanEnergy > 0.2)) { f.titanMode = !f.titanMode; f.titanNextShot = Math.max(f.titanNextShot, g.time + 0.3); }
  if (spec.id === "ion") {
    if (f.titanMode) { f.titanEnergy -= dt / VORTEX_TIME; if (f.titanEnergy <= 0) { f.titanEnergy = 0; f.titanMode = false; } }
    else f.titanEnergy = Math.min(1, f.titanEnergy + dt * VORTEX_REGEN);
  }
  f.titanBlocking = spec.id === "ronin" && f.titanMode && !!inp.aim;
  const w = titanWeapon(f);
  const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw);
  let wx = -sy * inp.fwd + cy * inp.right, wz = -cy * inp.fwd - sy * inp.right;
  const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
  const speed = spec.speed * (inp.sprint && inp.fwd > 0 ? 1.4 : 1);
  const T = TUNING;
  f.titanDash = Math.min(T.TITAN_DASH_CHARGES, f.titanDash + dt / T.TITAN_DASH_RECHARGE);
  const dashPressed = inp.jump && !f.titanJumpHeld; f.titanJumpHeld = inp.jump;
  if (dashPressed && f.titanDash >= 1) {
    // dash toward the held direction, or forward when standing still
    const dx = wl > 0.01 ? wx : -sy, dz = wl > 0.01 ? wz : -cy, dl = Math.hypot(dx, dz) || 1;
    f.titanDash -= 1; f.titanDashUntil = g.time + T.TITAN_DASH_TIME;
    f.vel.x = dx / dl * T.TITAN_DASH_SPEED; f.vel.z = dz / dl * T.TITAN_DASH_SPEED;
  }
  const abilityPressed = !!inp.gadget && !f.titanAbilityHeld; f.titanAbilityHeld = !!inp.gadget;
  if (abilityPressed && g.time >= f.titanAbilityReadyAt) {
    f.titanAbilityReadyAt = g.time + spec.ability.cooldown; f.titanAbilityUntil = g.time + spec.ability.duration;
    if (spec.id === "ion") fire(g, f, LASER_SHOT, -3);
    if (spec.id === "ronin") {
      const dx = wl > 0.01 ? wx : -sy, dz = wl > 0.01 ? wz : -cy, dl = Math.hypot(dx, dz) || 1;
      f.titanDashUntil = g.time + 0.3; f.vel.x = dx / dl * PHASE_DASH_SPEED; f.vel.z = dz / dl * PHASE_DASH_SPEED;
    }
  }
  const k = g.time < f.titanDashUntil ? 0 : 1 - Math.exp(-6 * dt);
  f.vel.x += (wx * speed - f.vel.x) * k; f.vel.z += (wz * speed - f.vel.z) * k;
  f.vel.y -= TUNING.GRAVITY * dt;
  moveAxis(g, f, "x", f.vel.x * dt); moveAxis(g, f, "z", f.vel.z * dt);
  const prevVy = f.vel.y, hy = moveAxis(g, f, "y", f.vel.y * dt);
  f.grounded = hy === 1 && prevVy <= 0; if (hy !== 0) f.vel.y = 0;
  if (f.titan) { f.titan.pos = { ...f.pos }; f.titan.yaw = f.yaw; }
  if (g.mapId === "shipment") clampToShipment(f);
  if (f.pos.y < -20) killFighter(g, f, null);
  if (f.titan?.doomed) { f.titan.hp -= TUNING.TITAN_DOOM_DECAY * dt; if (f.titan.hp <= 0) { destroyTitan(g, f, null); return; } }
  if (f.titanReloadUntil && g.time >= f.titanReloadUntil) { f.titanAmmo = w.mag; f.titanReloadUntil = 0; }
  if (inp.reload && !f.titanReloadUntil && f.titanAmmo < w.mag) f.titanReloadUntil = g.time + w.reload;
  const canFire = inp.fire && (w.auto || !f.triggerHeld); f.triggerHeld = inp.fire;
  if (spec.id === "ronin" && f.titanMode) {
    if (inp.fire && !f.titanBlocking && g.time >= f.titanNextShot) { f.titanNextShot = g.time + 60 / w.rpm; fire(g, f, w, -4); }
    return;
  }
  if (spec.id === "ion" && f.titanMode) return; // can't shoot through your own vortex
  if (canFire && !f.titanReloadUntil && g.time >= f.titanNextShot) {
    if (f.titanAmmo <= 0) f.titanReloadUntil = g.time + w.reload;
    else { f.titanAmmo--; f.titanNextShot = g.time + 60 / w.rpm; fire(g, f, w, -2); if (f.titanAmmo <= 0) f.titanReloadUntil = g.time + w.reload; }
  }
}

export function eye(f: Fighter): Vec3 { return { x: f.pos.x, y: f.pos.y + (f.inTitan ? TUNING.TITAN_EYE : f.sliding ? TUNING.SLIDE_EYE : TUNING.EYE), z: f.pos.z }; }
export function aimDir(f: Fighter): Vec3 {
  // free-look flips can carry pitch past vertical; only clamp normal aiming
  const raw = f.pitch + f.recoil.pitch, pitch = Math.abs(f.pitch) > 1.5 ? raw : Math.max(-1.5, Math.min(1.5, raw)), yaw = f.yaw + f.recoil.yaw;
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

function rayBox(o: Vec3, d: Vec3, mn: Vec3, mx: Vec3): number {
  let t0 = 0, t1 = Infinity;
  for (const a of ["x", "y", "z"] as const) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < mn[a] || o[a] > mx[a]) return Infinity; continue; }
    let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a];
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return Infinity;
  }
  return t0;
}

export function rayWorld(g: Game, o: Vec3, d: Vec3, max: number) {
  let t = max;
  for (const bx of g.boxes) { const h = rayBox(o, d, bx.min, bx.max); if (h < t) t = h; }
  return t;
}

function fire(g: Game, f: Fighter, w: Weapon, weaponId = f.weapon) {
  f.shots++;
  const o = eye(f), base = aimDir(f);
  if (w.rocket) {
    const homing = w.lock && f.lockProgress >= 1 ? g.fighters.find((e) => e.id === f.lockTarget) : undefined;
    g.rockets.push({ pos: { ...o }, dir: base, by: f, weapon: f.weapon, remaining: w.range, ...(homing ? { homing } : {}) });
    if (w.lock) { f.lockProgress = 0; f.lockTarget = null; }
    return;
  }
  if (w.melee && !f.inTitan) {
    // knife magnetism: snap the swing onto a close pilot in front and lunge toward them
    let best: Fighter | null = null, bestD = TUNING.LUNGE_RANGE;
    for (const e of g.fighters) {
      if (e === f || !e.alive || e.inTitan) continue;
      const c = { x: e.pos.x, y: e.pos.y + 0.9 * TUNING.PILOT_SCALE, z: e.pos.z }, dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z, dl = Math.hypot(dx, dy, dz);
      if (dl >= bestD || dl < 0.01) continue;
      if ((dx * base.x + dy * base.y + dz * base.z) / dl < TUNING.LUNGE_CONE) continue;
      if (rayWorld(g, o, { x: dx / dl, y: dy / dl, z: dz / dl }, dl) < dl - 0.3) continue;
      best = e; bestD = dl;
    }
    if (best) {
      const dx = best.pos.x - f.pos.x, dz = best.pos.z - f.pos.z, hl = Math.hypot(dx, dz) || 1;
      f.vel.x = dx / hl * TUNING.LUNGE_SPEED; f.vel.z = dz / hl * TUNING.LUNGE_SPEED;
      damage(g, best, f, w.damage, weaponId);
      return;
    }
  }
  const moving = Math.hypot(f.vel.x, f.vel.z) > 1 || !f.grounded;
  // Stationary single-projectile shots follow the pattern exactly; movement still reduces accuracy.
  const spread = w.spread * (f.id === 0 ? (moving ? 1.25 : 0) : 2.2);
  for (let p = 0; p < w.pellets; p++) {
    const pelletAngle = p * 2.399963229728653, pelletRadius = w.pellets > 1 ? Math.sqrt(p / (w.pellets - 1)) * w.spread : 0;
    const yaw = f.yaw + f.recoil.yaw;
    const horizontal = Math.cos(pelletAngle) * pelletRadius, vertical = Math.sin(pelletAngle) * pelletRadius;
    const jitter = () => spread ? (Math.random() - 0.5) * 2 * spread : 0;
    const d = { x: base.x + Math.cos(yaw) * horizontal + jitter(), y: base.y + vertical + jitter(), z: base.z - Math.sin(yaw) * horizontal + jitter() };
    const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
    let t = w.pierce ? w.range : rayWorld(g, o, d, w.range), target: Fighter | null = null, head = false;
    for (const e of g.fighters) {
      if (e === f || !e.alive) continue;
      const sc = e.inTitan ? 1 : TUNING.PILOT_SCALE, r = fighterRadius(e) * sc, ht = fighterHeight(e) * sc;
      const h = rayBox(o, d, { x: e.pos.x - r, y: e.pos.y, z: e.pos.z - r }, { x: e.pos.x + r, y: e.pos.y + ht, z: e.pos.z + r });
      if (h < t) { t = h; target = e; head = !e.inTitan && !e.sliding && o.y + d.y * h > e.pos.y + 1.45 * sc; }
    }
    const to = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
    if (p === 0 && !w.melee) g.tracers.push({ t: g.time, from: { x: o.x, y: o.y - 0.15, z: o.z }, to, byPlayer: f.id === 0 });
    if (target) {
      const falloff = w.cls !== "Sniper rifle" && !w.pierce && t > w.range * 0.5 ? 0.7 : 1;
      damage(g, target, f, w.melee ? w.damage : w.damage * falloff * (head ? TUNING.HEADSHOT_MULT : 1), weaponId, head);
    }
  }
}

function damage(g: Game, target: Fighter, by: Fighter, amt: number, weapon = by.weapon, head = false) {
  if (!target.alive) return;
  if (target.inTitan) { amt *= (weapon === -5 ? 1 : titanDamageScale(g, target)) * (WEAPONS[weapon]?.titanMult ?? 1); if (amt <= 0) return; }
  if (by.id === 0 && target !== by) g.lastHit = { t: g.time, kind: target.inTitan ? "titan" : head ? "head" : "body" };
  if (target.remote) {
    if (by.id === 0 && target.netId) { g.hitMarkerAt = g.time; g.outbox.push({ type: "hit", target: target.netId, dmg: Math.round(amt) }); }
    return;
  }
  if (g.mode === "online" && target.id === 0 && by.netId && by !== target) {
    const t = (target.dmgTaken ??= {});
    t[by.netId] = (t[by.netId] ?? 0) + Math.max(0, Math.min(amt, target.hp));
  }
  if (target.inTitan && target.titan) {
    target.titan.hp -= amt;
    if (by.id === 0) g.hitMarkerAt = g.time;
    if (target.id === 0) g.damageAt = g.time;
    if (target.titan.hp <= 0) {
      // first time at zero the titan is doomed with a draining emergency hull; zero again destroys it
      if (!target.titan.doomed) { target.titan.doomed = true; target.titan.hp = TUNING.TITAN_DOOM_HP; g.feed.push({ t: g.time, text: `${target.name}'s ${titanById(target.titanId).name} is doomed` }); }
      else destroyTitan(g, target, by);
    }
    return;
  }
  target.hp -= amt;
  if (by.id === 0) g.hitMarkerAt = g.time;
  if (target.id === 0) g.damageAt = g.time;
  if (target.hp <= 0) killFighter(g, target, target === by ? null : by, weapon);
}

function killFighter(g: Game, f: Fighter, by: Fighter | null, weapon = by?.weapon ?? 0) {
  const weaponName = weapon === -1 ? "Impulse" : weapon === -2 && by ? titanWeapon(by).name : weapon === -3 ? "Laser Shot" : weapon === -4 ? "Broadsword" : weapon === -5 ? "Rodeo" : weapon === -6 ? "Auto-Titan" : WEAPONS[weapon]?.name ?? "";
  f.alive = false; f.hp = 0; f.deaths++; f.respawnAt = g.time + TUNING.RESPAWN_TIME;
  if (g.mode === "online") {
    // each client owns its own death; the killer credits itself when it hears this
    g.outbox.push({ type: "death", killer: by?.netId ?? null, weapon: by ? weaponName : "", dmg: { ...(f.dmgTaken ?? {}) } });
    f.dmgTaken = {};
    g.feed.push({ t: g.time, text: by ? `${by.name} ⟶ ${f.name} (${weaponName})` : `${f.name} fell`, ...(by ? { killer: by.name, victim: f.name, weapon: weaponName } : {}) });
    return;
  }
  if (by) { by.kills++; if (by !== f) { healOnKill(by); buildTitanOnKill(by); } g.feed.push({ t: g.time, text: `${by.name} ⟶ ${f.name} (${weaponName})`, killer: by.name, victim: f.name, weapon: weaponName }); }
  else g.feed.push({ t: g.time, text: `${f.name} fell` });
  if (by && by.kills >= TUNING.KILLS_TO_WIN) endMatch(g, "Kill limit reached");
}

export function endMatch(g: Game, reason: string) {
  const top = Math.max(...g.fighters.map((f) => f.kills));
  g.over = { winners: g.fighters.filter((f) => f.kills === top).map((f) => f.name), reason };
}

/** Archer lock: holding aim on an enemy titan inside a narrow cone with line of sight builds a lock. */
function updateLock(g: Game, f: Fighter, aiming: boolean, dt: number) {
  let best: Fighter | null = null, bestA = TUNING.LOCK_CONE;
  if (aiming) {
    const o = eye(f), d = aimDir(f), range = WEAPONS[f.weapon]?.range ?? 300;
    for (const e of g.fighters) {
      if (e === f || !e.alive || !e.inTitan) continue;
      const c = { x: e.pos.x - o.x, y: e.pos.y + TUNING.TITAN_HEIGHT * 0.55 - o.y, z: e.pos.z - o.z }, dl = Math.hypot(c.x, c.y, c.z);
      if (dl > range || dl < 0.01) continue;
      const a = Math.acos(Math.max(-1, Math.min(1, (c.x * d.x + c.y * d.y + c.z * d.z) / dl)));
      if (a >= bestA || rayWorld(g, o, { x: c.x / dl, y: c.y / dl, z: c.z / dl }, dl) < dl - 1.5) continue;
      best = e; bestA = a;
    }
  }
  if (!best) { f.lockTarget = null; f.lockProgress = 0; return; }
  if (best.id !== f.lockTarget) { f.lockTarget = best.id; f.lockProgress = 0; }
  f.lockProgress = Math.min(1, f.lockProgress + dt / TUNING.LOCK_TIME);
}
/** True while an enemy is building a lock on this fighter or a homing missile is tracking them. */
export function lockedOn(g: Game, f: Fighter) {
  return g.fighters.some((o) => o !== f && o.alive && o.lockTarget === f.id && o.lockProgress > 0) || g.rockets.some((r) => r.homing === f);
}
/** Airborne pilot reaching a ledge lip within MANTLE_HEIGHT climbs straight onto it. */
function tryMantle(g: Game, f: Fighter, hx: number, hz: number) {
  const nx = hx ? -hx : 0, nz = hz ? -hz : 0, reach = TUNING.RADIUS + 0.35;
  const px = f.pos.x + nx * reach, pz = f.pos.z + nz * reach;
  let top = -Infinity;
  for (const b of g.boxes) if (px > b.min.x && px < b.max.x && pz > b.min.z && pz < b.max.z && b.max.y > f.pos.y && b.max.y <= f.pos.y + TUNING.MANTLE_HEIGHT) top = Math.max(top, b.max.y);
  if (top === -Infinity) return false;
  const p = { x: px, y: top + 0.01, z: pz };
  if (g.boxes.some((b) => overlaps(p, b))) return false;
  f.pos = p; f.vel.y = 0; f.vel.x = nx * 4 + f.vel.x * Math.abs(nz); f.vel.z = nz * 4 + f.vel.z * Math.abs(nx);
  f.grounded = true; f.jumpsLeft = 1; f.wallNormal = null; f.wallTime = 0; f.mantles++;
  return true;
}
export const embarking = (g: Game, f: Fighter) => f.inTitan && f.embarkAt >= 0 && g.time < f.embarkAt + TUNING.TITAN_EMBARK_TIME;
/** Grapple target along the aim ray in front of the first wall: enemy pilots get yanked, titans become moving anchors. */
function grappleFighter(g: Game, f: Fighter, o: Vec3, d: Vec3, wallT: number): { f: Fighter; kind: "pilot" | "titan"; at: Vec3 } | null {
  let best: { f: Fighter; kind: "pilot" | "titan"; at: Vec3 } | null = null, bestT = wallT;
  const test = (e: Fighter, base: Vec3, r: number, h: number, kind: "pilot" | "titan") => {
    const cx = base.x - o.x, cy = base.y + h / 2 - o.y, cz = base.z - o.z;
    const t = cx * d.x + cy * d.y + cz * d.z;
    if (t <= 0 || t >= bestT) return;
    const p = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
    if (Math.hypot(p.x - base.x, p.z - base.z) > r || p.y < base.y - 0.3 || p.y > base.y + h + 0.3) return;
    best = { f: e, kind, at: p }; bestT = t;
  };
  for (const e of g.fighters) {
    if (e === f) { if (e.titan && !e.inTitan && g.time >= e.titan.landAt) test(e, e.titan.pos, TUNING.TITAN_RADIUS * 1.2, TUNING.TITAN_HEIGHT, "titan"); continue; }
    if (!e.alive) continue;
    if (e.inTitan) test(e, e.pos, TUNING.TITAN_RADIUS * 1.2, TUNING.TITAN_HEIGHT, "titan");
    else test(e, e.pos, 0.9 * TUNING.PILOT_SCALE, TUNING.HEIGHT * TUNING.PILOT_SCALE, "pilot");
  }
  return best;
}
/** Falling onto an enemy titan's back starts a rodeo. */
function tryRodeo(g: Game, f: Fighter) {
  if (!f.alive || f.inTitan || f.vel.y > 0) return;
  for (const e of g.fighters) {
    if (e === f || !e.alive || !e.inTitan) continue;
    const top = e.pos.y + TUNING.TITAN_HEIGHT;
    if (Math.hypot(f.pos.x - e.pos.x, f.pos.z - e.pos.z) < TUNING.TITAN_RADIUS + 0.6 && f.pos.y >= top - 0.8 && f.pos.y <= top + 1.2) {
      f.rodeo = e.id; f.rodeoAt = g.time; f.grapple = null; f.sliding = false; f.wallNormal = null;
      return;
    }
  }
}
/** Riding a titan: stick to its back, jump to bail, after RODEO_TIME rip the hatch for big hull damage and get thrown clear. Returns true when movement is handled. */
function stepRodeo(g: Game, f: Fighter, inp: Input) {
  const e = g.fighters.find((o) => o.id === f.rodeo);
  if (!f.alive || !e || !e.alive || !e.inTitan) { f.rodeo = null; return false; }
  const jump = inp.jump && !f.jumpHeld; f.jumpHeld = inp.jump;
  f.pos = { x: e.pos.x + Math.sin(e.yaw) * TUNING.TITAN_RADIUS * 0.5, y: e.pos.y + TUNING.TITAN_HEIGHT * 0.88, z: e.pos.z + Math.cos(e.yaw) * TUNING.TITAN_RADIUS * 0.5 };
  f.yaw = e.yaw;
  f.vel = { x: 0, y: 0, z: 0 }; f.grounded = true;
  const launch = (up: number, back: number) => {
    f.rodeo = null; f.grounded = false; f.jumpsLeft = 1;
    f.vel = { x: Math.sin(e.yaw) * back, y: up, z: Math.cos(e.yaw) * back };
  };
  if (jump) { launch(TUNING.JUMP_V, 4); f.jumps++; return true; }
  if (g.time - f.rodeoAt >= TUNING.RODEO_TIME) { damage(g, e, f, TUNING.RODEO_DAMAGE, -5); launch(12, TUNING.RODEO_LAUNCH); }
  return true;
}
/** A landed, empty titan guards its spot and shoots the nearest visible enemy. */
function stepAutoTitan(g: Game, f: Fighter, dt = 0) {
  const t = f.titan!, w = titanById(f.titanId).weapon, o = { x: t.pos.x, y: t.pos.y + TUNING.TITAN_EYE, z: t.pos.z };
  let best: Fighter | null = null, bestD = TUNING.AUTO_TITAN_RANGE, aim: Vec3 = o;
  for (const e of g.fighters) {
    if (e === f || !e.alive || (isCloaked(g, e) && !e.inTitan)) continue;
    const c = { x: e.pos.x, y: e.pos.y + fighterHeight(e) * (e.inTitan ? 0.55 : 0.5 * TUNING.PILOT_SCALE), z: e.pos.z };
    const dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z, dl = Math.hypot(dx, dy, dz);
    if (dl >= bestD || dl < 0.5) continue;
    if (rayWorld(g, o, { x: dx / dl, y: dy / dl, z: dz / dl }, dl) < dl - 0.5) continue;
    best = e; bestD = dl; aim = c;
  }
  if (!best) { patrolTitan(g, t, dt); return; }
  t.goal = null;
  t.yaw = Math.atan2(-(aim.x - o.x), -(aim.z - o.z));
  if (g.time < (t.nextShot ?? 0)) return;
  t.nextShot = g.time + 60 / (w.rpm * TUNING.AUTO_TITAN_RATE);
  g.tracers.push({ t: g.time, from: o, to: aim, byPlayer: false });
  damage(g, best, f, w.damage * Math.max(1, w.pellets * 0.6) * TUNING.AUTO_TITAN_DAMAGE, -6);
}

/** No enemy in sight: walk between random points around the spot the titan was left at. */
function patrolTitan(g: Game, t: TitanUnit, dt: number) {
  const T = TUNING;
  t.home ??= { ...t.pos };
  const fits = (x: number, z: number, y: number) => !g.boxes.some((b) => x + T.TITAN_RADIUS > b.min.x && x - T.TITAN_RADIUS < b.max.x && z + T.TITAN_RADIUS > b.min.z && z - T.TITAN_RADIUS < b.max.z && y + T.TITAN_HEIGHT > b.min.y && y + 0.6 < b.max.y);
  const ground = (x: number, z: number) => Math.max(0, ...g.boxes.filter((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= t.pos.y + 0.6).map((b) => b.max.y));
  if (!t.goal || g.time >= (t.goalUntil ?? 0) || Math.hypot(t.goal.x - t.pos.x, t.goal.z - t.pos.z) < 1) {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * (T.AUTO_TITAN_PATROL_RADIUS - 4);
    t.goal = { x: t.home.x + Math.cos(a) * r, y: t.home.y, z: t.home.z + Math.sin(a) * r }; t.goalUntil = g.time + 10;
  }
  const dx = t.goal.x - t.pos.x, dz = t.goal.z - t.pos.z, dl = Math.hypot(dx, dz) || 1, step = T.AUTO_TITAN_PATROL_SPEED * dt;
  const nx = t.pos.x + dx / dl * step, nz = t.pos.z + dz / dl * step, ny = ground(nx, nz);
  if (Math.abs(ny - t.pos.y) > 0.6 || !fits(nx, nz, ny)) { t.goal = null; return; }
  t.pos = { x: nx, y: ny, z: nz }; t.yaw = Math.atan2(-dx, -dz);
}

function botInput(g: Game, f: Fighter): Input {
  const player = g.fighters[0]!;
  const inp: Input = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
  // find nearest visible enemy
  let target: Fighter | null = null, best = Infinity;
  const o = eye(f);
  for (const e of g.fighters) {
    if (e === f || !e.alive) continue;
    const ep = eye(e); const d = Math.sqrt(dist2(o, ep));
    if (d > 45 || d >= best || (isCloaked(g, e) && d > TUNING.CLOAK_REVEAL_DIST)) continue;
    const dir = { x: (ep.x - o.x) / d, y: (ep.y - o.y) / d, z: (ep.z - o.z) / d };
    if (rayWorld(g, o, dir, d) < d - 0.5) continue;
    // bots prefer the player a bit
    best = e === player ? d * 0.8 : d; target = e;
  }
  if (!f.goal || (f.thinkAt ?? 0) < g.time || dist2(f.pos, f.goal) < 4) {
    const sp = g.mapId === "exoplanet" ? g.spawns[Math.floor(Math.random() * g.spawns.length)] : null;
    f.goal = sp ? { x: sp.x + (Math.random() - 0.5) * 10, y: 0, z: sp.z + (Math.random() - 0.5) * 10 } : { x: (Math.random() - 0.5) * 52, y: 0, z: (Math.random() - 0.5) * 52 };
    f.thinkAt = g.time + 4 + Math.random() * 4;
  }
  // bots call in and board their titans when ready
  if (f.titanMeter >= 100 && !f.titan) inp.titan = !f.titanHeld;
  else if (f.titan && !f.inTitan && g.time >= f.titan.landAt) { if (canEmbark(g, f)) inp.titan = !f.titanHeld; else { f.goal = { ...f.titan.pos }; target = null; } }
  if (target) {
    const ep = eye(target);
    const dx = ep.x - o.x, dz = ep.z - o.z, dy = ep.y - o.y - 0.2;
    const desiredYaw = Math.atan2(-dx, -dz), desiredPitch = Math.atan2(dy, Math.hypot(dx, dz));
    let dyaw = desiredYaw - f.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    f.yaw += dyaw * 0.08; f.pitch += (desiredPitch - f.pitch) * 0.08;
    inp.fire = Math.abs(dyaw) < 0.12 && Math.random() < 0.7;
    inp.right = Math.sin(g.time * 1.3 + f.id) > 0 ? 1 : -1; inp.fwd = best > 15 ? 1 : 0;
  } else {
    const dx = f.goal.x - f.pos.x, dz = f.goal.z - f.pos.z;
    const dyaw = Math.atan2(-dx, -dz) - f.yaw;
    f.yaw += Math.atan2(Math.sin(dyaw), Math.cos(dyaw)) * 0.1; f.pitch *= 0.9;
    inp.fwd = 1;
    if (Math.hypot(f.vel.x, f.vel.z) < 2 && f.grounded) inp.jump = true; // stuck: hop
    if (f.ammo[f.weapon]! < WEAPONS[f.weapon]!.mag / 2) inp.reload = true;
  }
  return inp;
}

export function throwGrenade(g: Game, f: Fighter) {
  const o = eye(f), cp = Math.cos(f.pitch);
  const d = { x: -Math.sin(f.yaw) * cp, y: Math.sin(f.pitch), z: -Math.cos(f.yaw) * cp };
  const v = TUNING.NADE_SPEED;
  g.grenades.push({ pos: { x: o.x + d.x * 0.5, y: o.y + d.y * 0.5, z: o.z + d.z * 0.5 },
    vel: { x: d.x * v + f.vel.x * 0.5, y: d.y * v + 3, z: d.z * v + f.vel.z * 0.5 }, by: f, explodeAt: g.time + TUNING.NADE_FUSE });
}
const inWorld = (g: Game, p: Vec3) => p.y < 0 || g.boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
/** Impulse grenades bounce, then knock everyone nearby away (little damage, none to the thrower). */
export function stepGrenades(g: Game, dt: number) {
  const T = TUNING;
  g.grenades = g.grenades.filter((n) => {
    n.vel.y -= T.GRAVITY * dt;
    for (const ax of ["x", "y", "z"] as const) {
      const prev = n.pos[ax]; n.pos[ax] += n.vel[ax] * dt;
      if (inWorld(g, n.pos)) {
        n.pos[ax] = prev; n.vel[ax] *= -0.35;
        if (ax === "y") { n.vel.x *= 0.7; n.vel.z *= 0.7; }
      }
    }
    if (g.time < n.explodeAt) return true;
    g.explosions.push({ t: g.time, pos: { ...n.pos }, radius: T.NADE_RADIUS });
    for (const f of g.fighters) {
      if (!f.alive) continue;
      const c = { x: f.pos.x, y: f.pos.y + fighterHeight(f) / 2, z: f.pos.z };
      const dl = { x: c.x - n.pos.x, y: c.y - n.pos.y, z: c.z - n.pos.z };
      const d = Math.hypot(dl.x, dl.y, dl.z);
      if (d >= T.NADE_RADIUS) continue;
      if (d > 0.001 && rayWorld(g, n.pos, { x: dl.x / d, y: dl.y / d, z: dl.z / d }, d) < d - 0.01) continue;
      const k = 1 - d / T.NADE_RADIUS, len = Math.max(d, 0.001), imp = T.NADE_IMPULSE * k;
      const v = { x: dl.x / len * imp, y: Math.max(dl.y / len, 0.35) * imp, z: dl.z / len * imp };
      if (f !== n.by) damage(g, f, n.by, T.NADE_DAMAGE * k, -1);
      if (f.remote) { if (n.by.id === 0 && f.netId) g.outbox.push({ type: "push", target: f.netId, x: v.x, y: v.y, z: v.z }); }
      else if (f.alive) pushFighter(f, v);
    }
    return false;
  });
}

/** Swept projectile collision prevents fast rockets from passing through thin cover. */
export function stepRockets(g: Game, dt: number) {
  g.rockets = g.rockets.filter((r) => {
    const w = WEAPONS[r.weapon];
    if (!w?.rocket) return false;
    const h = r.homing;
    if (h && h.alive && h.inTitan) {
      const tx = h.pos.x - r.pos.x, ty = h.pos.y + TUNING.TITAN_HEIGHT * 0.55 - r.pos.y, tz = h.pos.z - r.pos.z, tl = Math.hypot(tx, ty, tz) || 1;
      const k = Math.min(1, TUNING.HOMING_TURN * dt);
      const nx = r.dir.x + (tx / tl - r.dir.x) * k, ny = r.dir.y + (ty / tl - r.dir.y) * k, nz = r.dir.z + (tz / tl - r.dir.z) * k, nl = Math.hypot(nx, ny, nz) || 1;
      r.dir = { x: nx / nl, y: ny / nl, z: nz / nl };
    }
    const travel = Math.min(r.remaining, w.rocket.speed * dt);
    let distance = rayWorld(g, r.pos, r.dir, travel);
    let direct: Fighter | null = null;
    for (const f of g.fighters) {
      if (f === r.by || !f.alive) continue;
      const fr = fighterRadius(f);
      const h = rayBox(r.pos, r.dir, { x: f.pos.x - fr, y: f.pos.y, z: f.pos.z - fr }, { x: f.pos.x + fr, y: f.pos.y + fighterHeight(f), z: f.pos.z + fr });
      if (h < distance) { distance = h; direct = f; }
    }
    // Keep the blast just outside the struck surface so cover checks start in open space.
    const advance = Math.max(0, distance - (distance < travel ? 0.01 : 0));
    r.pos = { x: r.pos.x + r.dir.x * advance, y: r.pos.y + r.dir.y * advance, z: r.pos.z + r.dir.z * advance };
    r.remaining -= travel;
    if (distance >= travel && r.remaining > 0) return true;
    g.explosions.push({ t: g.time, pos: { ...r.pos }, radius: w.rocket.radius });
    for (const f of g.fighters) {
      if (!f.alive) continue;
      const center = { x: f.pos.x, y: f.pos.y + fighterHeight(f) / 2, z: f.pos.z };
      const delta = { x: center.x - r.pos.x, y: center.y - r.pos.y, z: center.z - r.pos.z };
      const d = Math.hypot(delta.x, delta.y, delta.z);
      if (f !== direct && d >= w.rocket.radius) continue;
      if (f !== direct && d > 0.001 && rayWorld(g, r.pos, { x: delta.x / d, y: delta.y / d, z: delta.z / d }, d) < d - 0.01) continue;
      const amount = f === direct ? w.damage : w.damage * (1 - d / w.rocket.radius);
      const self = f === r.by;
      damage(g, f, r.by, amount * (self ? TUNING.ROCKET_SELF_DAMAGE : 1), r.weapon);
      if (self && f.alive && !f.inTitan) {
        const impulse = TUNING.ROCKET_JUMP_IMPULSE * (1 - d / w.rocket.radius);
        const length = Math.max(d, 0.001);
        f.vel.x += delta.x / length * impulse;
        f.vel.y += delta.y / length * impulse * TUNING.ROCKET_JUMP_UP_SCALE;
        f.vel.z += delta.z / length * impulse;
        capMovementSpeed(f);
        f.grounded = false; f.wallNormal = null; f.wallTime = 0;
      }
    }
    return false;
  });
  g.explosions = g.explosions.filter((e) => g.time - e.t < 0.35);
}

export function step(g: Game, playerInput: Input, dt: number) {
  if (g.over) return;
  g.time += dt;
  for (const f of g.fighters) {
    if (f.remote) continue;
    if (!f.alive) { if (g.time >= f.respawnAt) spawn(g, f); continue; }
    stepFighter(g, f, f.id === 0 ? playerInput : botInput(g, f), dt);
    if (g.over) return;
  }
  for (const f of g.fighters) if (!f.remote && f.titan && !f.inTitan && g.time >= f.titan.landAt) stepAutoTitan(g, f, dt);
  if (g.over) return;
  stepRockets(g, dt);
  stepGrenades(g, dt);
  g.tracers = g.tracers.filter((t) => g.time - t.t < 0.08);
  g.feed = g.feed.filter((x) => g.time - x.t < 5);
  if (g.mode === "bots" && g.time >= TUNING.MATCH_TIME) endMatch(g, "Time limit");
}
