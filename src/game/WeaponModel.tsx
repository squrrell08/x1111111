import { useMemo } from "react";
import { WEAPONS, weaponSight } from "./sim";

// Handmade procedural guns styled after Titanfall 2's arsenal (no asset packs).
// Local space: muzzle points -Z, pistol grip near the origin (hands in Models.tsx rely on this).
type V3 = [number, number, number];
type Mat = "metal" | "grip" | "field" | "accent" | "steel" | "lens" | "glow";
type Part = { k: "b" | "c" | "t"; p: V3; s: V3; m: Mat; r?: V3 };
const box = (p: V3, s: V3, m: Mat = "metal", r?: V3): Part => ({ k: "b", p, s, m, ...(r ? { r } : {}) });
/** cylinder along Z: s = [radius, length, segments] */
const cyl = (p: V3, s: V3, m: Mat = "steel", r?: V3): Part => ({ k: "c", p, s, m, ...(r ? { r } : {}) });
/** ring facing Z: s = [radius, tube, segments] */
const ring = (p: V3, s: V3, m: Mat = "metal"): Part => ({ k: "t", p, s, m });

const grip = (z = -0.06, y = -0.1, tilt = 0.25) => box([0, y, z], [0.05, 0.13, 0.06], "grip", [tilt, 0, 0]);
const guard = (z = -0.11) => box([0, -0.07, z], [0.02, 0.012, 0.09], "metal");
const vents = (z0: number, n: number, y = 0.0, x = 0.042) => Array.from({ length: n }, (_, i) => box([x, y, z0 - i * 0.04], [0.004, 0.025, 0.018], "field"));

function rifleR201(): Part[] { // Aster-16: R-201 style boxy carbine
  return [box([0, 0, -0.18], [0.075, 0.1, 0.34]), box([0, 0.065, -0.2], [0.04, 0.025, 0.3], "field"),
    box([0, 0.0, -0.45], [0.07, 0.075, 0.22], "field"), ...vents(-0.38, 4), cyl([0, 0.01, -0.62], [0.016, 0.16, 8]),
    box([0, 0.01, -0.7], [0.035, 0.035, 0.05], "metal"), box([0, -0.12, -0.2], [0.045, 0.16, 0.07], "accent", [-0.15, 0, 0]),
    grip(), guard(), box([0, -0.01, 0.08], [0.05, 0.08, 0.16], "grip"), box([0, -0.04, 0.17], [0.055, 0.11, 0.03], "metal")];
}
function smgAlternator(): Part[] { // Pulse-9: Alternator twin barrels
  return [box([0, 0, -0.14], [0.07, 0.09, 0.26]), cyl([0.022, 0.015, -0.36], [0.017, 0.2, 8]), cyl([-0.022, 0.015, -0.36], [0.017, 0.2, 8]),
    box([0, 0.015, -0.3], [0.08, 0.05, 0.05], "field"), box([0, 0.06, -0.12], [0.03, 0.02, 0.2], "field"),
    box([0.06, -0.06, -0.14], [0.05, 0.14, 0.04], "accent", [0, 0, -0.5]), grip(), guard(), box([0, 0.0, 0.05], [0.03, 0.05, 0.12], "steel")];
}
function shotgunEva(): Part[] { // Breaker-12: EVA-8 wide block shotgun
  return [box([0, 0, -0.22], [0.1, 0.13, 0.44]), box([0, 0.02, -0.5], [0.09, 0.08, 0.14], "field"),
    cyl([0.02, 0.03, -0.6], [0.02, 0.1, 8]), cyl([-0.02, 0.03, -0.6], [0.02, 0.1, 8]), box([0, -0.07, -0.42], [0.08, 0.05, 0.16], "grip"),
    box([0, -0.13, -0.22], [0.07, 0.12, 0.1], "accent"), ...vents(-0.12, 5, 0.03, 0.052), grip(), guard(), box([0, -0.02, 0.1], [0.06, 0.09, 0.18], "grip")];
}
function marksmanG2(): Part[] { // Vantage-7: G2A5 long-rail marksman
  return [box([0, 0, -0.2], [0.07, 0.09, 0.4]), box([0, 0.0, -0.5], [0.05, 0.06, 0.22], "field"), cyl([0, 0.0, -0.7], [0.017, 0.2, 8]),
    box([0, 0.0, -0.81], [0.04, 0.03, 0.04]), box([0, -0.11, -0.22], [0.045, 0.1, 0.06], "accent"), grip(), guard(),
    box([0, -0.01, 0.1], [0.04, 0.09, 0.2], "grip"), box([0, 0.06, -0.3], [0.03, 0.02, 0.36], "field")];
}
function sniperKraber(len: number): Part[] { // Longshot-50: Kraber with huge brake
  return [box([0, 0, -0.18], [0.08, 0.11, 0.38]), cyl([0, 0.01, -0.4 - len * 0.4], [0.022, len * 0.8, 10]),
    box([0, 0.01, -0.35 - len * 0.8], [0.06, 0.05, 0.1], "metal"), ...[0, 1, 2].map((i) => box([0, 0.01, -0.33 - len * 0.8 + i * 0.03], [0.065, 0.012, 0.012], "field")),
    box([0, -0.11, -0.12], [0.06, 0.1, 0.08], "accent"), grip(), guard(), box([0, -0.02, 0.12], [0.05, 0.12, 0.24], "grip"),
    box([0, -0.07, 0.25], [0.06, 0.15, 0.03], "metal"), box([0, -0.1, -0.6], [0.01, 0.12, 0.01], "steel", [0.4, 0, 0])];
}
function lmgSpitfire(): Part[] { // Bastion-60: Spitfire heavy body, side box mag
  return [box([0, 0, -0.2], [0.11, 0.13, 0.42]), box([0, 0.02, -0.5], [0.09, 0.09, 0.2], "field"), ...vents(-0.44, 4, 0.02, 0.047),
    cyl([0, 0.02, -0.68], [0.022, 0.18, 8]), box([0, 0.085, -0.2], [0.06, 0.03, 0.26], "field"),
    box([0, -0.14, -0.22], [0.13, 0.14, 0.14], "accent"), grip(), guard(), box([0, -0.02, 0.11], [0.06, 0.1, 0.2], "grip"), box([0, 0.07, -0.42], [0.02, 0.05, 0.02], "steel")];
}
function pistolRE45(): Part[] {
  return [box([0, 0.0, -0.12], [0.045, 0.06, 0.24]), box([0, 0.035, -0.12], [0.04, 0.02, 0.22], "field"), cyl([0, 0.0, -0.25], [0.012, 0.03, 8]),
    box([0, -0.07, -0.02], [0.04, 0.12, 0.055], "grip", [0.2, 0, 0]), box([0, -0.035, -0.07], [0.015, 0.01, 0.06], "metal")];
}
function revolverWingman(): Part[] {
  return [box([0, 0.0, -0.06], [0.05, 0.07, 0.12]), cyl([0, 0.0, -0.08], [0.035, 0.06, 6], "steel"), box([0, 0.01, -0.2], [0.035, 0.05, 0.18], "metal"),
    box([0, 0.042, -0.2], [0.012, 0.02, 0.18], "field"), cyl([0, 0.01, -0.3], [0.013, 0.03, 8]),
    box([0, -0.07, 0.01], [0.045, 0.12, 0.055], "grip", [0.3, 0, 0]), box([0, 0.045, 0.0], [0.01, 0.02, 0.03], "steel")];
}
function launcherBox(): Part[] { // Rupture-RL: boxy SMR/Sidewinder-like launcher
  return [box([0, 0, -0.3], [0.17, 0.17, 0.78], "field"), ring([0, 0, -0.7], [0.07, 0.015, 12], "steel"), box([0, 0, -0.69], [0.13, 0.13, 0.02], "metal"),
    box([0, 0.11, -0.3], [0.05, 0.04, 0.4], "metal"), ...vents(-0.15, 6, 0, 0.087), box([0, -0.16, -0.05], [0.06, 0.16, 0.08], "grip", [0.2, 0, 0]),
    box([0, -0.12, -0.3], [0.05, 0.08, 0.06], "accent")];
}
function railArc(): Part[] { // Arc-Rail: Kraber frame wrapped in glowing coils
  return [...sniperKraber(0.9), ...[0, 1, 2, 3, 4].map((i) => ring([0, 0.01, -0.5 - i * 0.12], [0.04, 0.008, 10], "glow"))];
}
function chargeRifle(): Part[] { // Charge Rifle: heavy body, split prongs, charge cells
  return [box([0, 0, -0.25], [0.1, 0.13, 0.5]), box([0, 0.04, -0.62], [0.025, 0.03, 0.26], "metal"), box([0, -0.04, -0.62], [0.025, 0.03, 0.26], "metal"),
    box([0, 0.0, -0.62], [0.008, 0.02, 0.24], "glow"), ...[0, 1, 2].map((i) => box([0.052, 0.0, -0.18 - i * 0.08], [0.006, 0.05, 0.05], "glow")),
    box([0, -0.12, -0.22], [0.07, 0.1, 0.1], "accent"), grip(), guard(), box([0, -0.02, 0.1], [0.06, 0.1, 0.18], "grip")];
}
function magLauncher(): Part[] { // Mag Launcher: MGL revolving drum
  return [cyl([0, -0.01, -0.12], [0.085, 0.16, 6], "accent"), box([0, 0.0, -0.06], [0.07, 0.12, 0.08], "metal"),
    cyl([0, 0.02, -0.34], [0.045, 0.3, 10], "field"), ring([0, 0.02, -0.49], [0.045, 0.01, 10], "steel"), box([0, 0.08, -0.25], [0.03, 0.02, 0.3], "metal"),
    box([0, -0.16, -0.04], [0.05, 0.14, 0.06], "grip", [0.25, 0, 0]), box([0, -0.02, 0.1], [0.04, 0.07, 0.16], "grip")];
}
function thunderbolt(): Part[] { // Thunderbolt: squat launcher with a big glowing orb muzzle
  return [box([0, 0, -0.3], [0.18, 0.2, 0.62], "field"), cyl([0, 0, -0.65], [0.1, 0.1, 12], "metal"),
    { k: "c", p: [0, 0, -0.705], s: [0.07, 0.02, 12], m: "glow" }, ...vents(-0.12, 6, 0.03, 0.092),
    box([0, 0.13, -0.32], [0.06, 0.05, 0.22], "metal"), box([0, -0.18, -0.05], [0.06, 0.16, 0.08], "grip", [0.2, 0, 0]), box([0, -0.14, -0.32], [0.08, 0.1, 0.1], "accent")];
}
function archer(): Part[] { // Archer: long tube, big lock-on optic with screen
  return [cyl([0, 0, -0.42], [0.08, 0.9, 12], "field"), ring([0, 0, -0.87], [0.08, 0.015, 12], "steel"), ring([0, 0, 0.03], [0.09, 0.015, 12], "steel"),
    box([-0.11, 0.06, -0.25], [0.06, 0.1, 0.22], "metal"), box([-0.141, 0.06, -0.25], [0.004, 0.07, 0.15], "glow"),
    box([0, -0.16, -0.05], [0.06, 0.16, 0.08], "grip", [0.2, 0, 0]), box([0, -0.12, -0.35], [0.05, 0.12, 0.06], "grip")];
}
function dataKnife(): Part[] {
  return [box([0, 0, -0.22], [0.012, 0.05, 0.34], "steel"), box([0, 0.0, -0.22], [0.014, 0.01, 0.3], "glow"),
    box([0, 0, -0.03], [0.1, 0.03, 0.04], "metal"), box([0, 0, 0.08], [0.04, 0.06, 0.18], "grip"),
    ...[0.025, 0.065, 0.105, 0.145].map((z) => box([0, 0, z], [0.046, 0.066, 0.008], "metal"))];
}

const BUILDERS: Record<string, () => Part[]> = {
  "Assault rifle": rifleR201, SMG: smgAlternator, Shotgun: shotgunEva, "Marksman rifle": marksmanG2,
  "Sniper rifle": () => sniperKraber(1.0), LMG: lmgSpitfire, Pistol: pistolRE45, Revolver: revolverWingman,
  "Rocket launcher": launcherBox, Railgun: railArc, "Charge rifle": chargeRifle, "Mag launcher": magLauncher,
  Thunderbolt: thunderbolt, Archer: archer, Melee: dataKnife,
};

export default function WeaponModel({ weapon }: { weapon: number; textures?: boolean }) {
  const palette = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    return { metal: token("--weapon-metal"), grip: token("--weapon-grip"), field: token("--weapon-field"), accent: token("--weapon-accent"), steel: token("--weapon-steel"), lens: token("--weapon-lens"), glow: token("--weapon-accent") };
  }, []);
  const w = WEAPONS[weapon];
  const parts = useMemo(() => (w ? (BUILDERS[w.cls] ?? rifleR201)() : []), [w]);
  if (!w) return null;
  const sight = weaponSight(weapon);
  const mat = (m: Mat) => m === "glow"
    ? <meshStandardMaterial color={palette.glow} emissive={palette.glow} emissiveIntensity={1.6} />
    : <meshStandardMaterial color={palette[m]} metalness={m === "grip" ? 0.1 : m === "steel" ? 0.85 : 0.6} roughness={m === "grip" ? 0.85 : m === "steel" ? 0.3 : 0.45} />;
  const scopeLen = w.cls === "Sniper rifle" || w.cls === "Railgun" ? 0.3 : 0.22;
  return <group name={`weapon-${weapon}`}>
    {parts.map((pt, i) => <mesh key={i} position={pt.p} rotation={pt.k === "c" ? [Math.PI / 2 + (pt.r?.[0] ?? 0), pt.r?.[1] ?? 0, pt.r?.[2] ?? 0] : pt.r ?? [0, 0, 0]}>
      {pt.k === "b" ? <boxGeometry args={pt.s} /> : pt.k === "c" ? <cylinderGeometry args={[pt.s[0], pt.s[0], pt.s[1], pt.s[2]]} /> : <torusGeometry args={[pt.s[0], pt.s[1], 6, pt.s[2]]} />}
      {mat(pt.m)}
    </mesh>)}
    {sight === "scope" && <>
      <mesh position={[0, 0.11, -0.24]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.04, 0.045, scopeLen, 10]} />{mat("metal")}</mesh>
      <mesh position={[0, 0.11, -0.24 + scopeLen / 2 + 0.001]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.034, 12]} /><meshStandardMaterial color={palette.lens} metalness={0.65} roughness={0.12} side={2} /></mesh>
      <mesh position={[0, 0.075, -0.24]}><boxGeometry args={[0.03, 0.03, 0.08]} />{mat("field")}</mesh>
    </>}
    {sight === "red-dot" && <group position={[0, 0.1, -0.2]}>
      <mesh><boxGeometry args={[0.05, 0.012, 0.06]} />{mat("field")}</mesh>
      <mesh position={[0, 0.03, 0]}><torusGeometry args={[0.03, 0.007, 6, 12]} />{mat("metal")}</mesh>
    </group>}
    {sight === "iron" && !w.rocket && <mesh position={[0, 0.06, w.cls === "Pistol" || w.cls === "Revolver" ? -0.22 : -0.45]}><boxGeometry args={[0.012, 0.03, 0.015]} />{mat("steel")}</mesh>}
  </group>;
}
