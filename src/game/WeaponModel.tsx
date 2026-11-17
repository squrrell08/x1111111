import { useMemo } from "react";
import { WEAPONS, weaponSight } from "./sim";

// Original alpha silhouettes, with small mechanical details rather than a redesign.
export default function WeaponModel({ weapon }: { weapon: number; textures?: boolean }) {
  const palette = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    return { metal: token("--weapon-metal"), grip: token("--weapon-grip"), field: token("--weapon-field"), accent: token("--weapon-accent"), steel: token("--weapon-steel"), lens: token("--weapon-lens") };
  }, []);
  const w = WEAPONS[weapon];
  if (!w) return null;
  const length = w.cls === "Railgun" || w.cls === "Charge rifle" ? 1.2 : w.cls === "Sniper rifle" ? 1.35 : w.cls === "Shotgun" ? 0.75 : w.cls === "Pistol" || w.cls === "Revolver" ? 0.3 : w.cls === "SMG" ? 0.45 : 0.65;
  return <group name={`weapon-${weapon}`}>
    {w.melee ? <>
      <mesh position={[0, 0, -0.24]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.065, 0.4, 4]} /><meshStandardMaterial color={palette.steel} metalness={0.85} roughness={0.25} /></mesh>
      <mesh position={[0, 0, -0.02]}><boxGeometry args={[0.18, 0.035, 0.04]} /><meshStandardMaterial color={palette.metal} metalness={0.7} roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.08]}><boxGeometry args={[0.065, 0.07, 0.18]} /><meshStandardMaterial color={palette.grip} roughness={0.8} /></mesh>
      {[0.025, 0.065, 0.105, 0.145].map((z) => <mesh key={z} position={[0, 0, z]}><boxGeometry args={[0.071, 0.075, 0.008]} /><meshStandardMaterial color={palette.metal} roughness={0.85} /></mesh>)}
    </> : w.rocket ? <>
      <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.85, 12, 1, true]} /><meshStandardMaterial color={palette.field} metalness={0.55} roughness={0.5} side={2} /></mesh>
      {[-0.73, 0.09].map((z) => <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.012, 6, 12]} /><meshStandardMaterial color={palette.metal} metalness={0.75} roughness={0.35} /></mesh>)}
      <mesh position={[0, -0.16, -0.05]}><boxGeometry args={[0.07, 0.22, 0.1]} /><meshStandardMaterial color={palette.grip} roughness={0.8} /></mesh>
      <mesh position={[0, 0.16, -0.25]}><boxGeometry args={[0.04, 0.13, 0.06]} /><meshStandardMaterial color={palette.metal} metalness={0.7} roughness={0.3} /></mesh>
    </> : <>
      <mesh position={[0, 0, -length / 2]}><boxGeometry args={[0.08, 0.1, length]} /><meshStandardMaterial color={palette.metal} metalness={0.6} roughness={0.4} /></mesh>
      <mesh position={[0, -0.1, -0.08]}><boxGeometry args={[w.cls === "LMG" ? 0.16 : 0.06, 0.16, w.cls === "LMG" ? 0.16 : 0.08]} /><meshStandardMaterial color={palette.accent} metalness={0.25} roughness={0.55} /></mesh>
      <mesh position={[0, 0, -length - 0.025]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.05, 10, 1, true]} /><meshStandardMaterial color={palette.steel} metalness={0.85} roughness={0.3} side={2} /></mesh>
      <mesh position={[0.041, 0.015, -length * 0.35]}><boxGeometry args={[0.006, 0.025, Math.min(0.11, length / 4)]} /><meshStandardMaterial color={palette.grip} metalness={0.5} roughness={0.5} /></mesh>
      {weaponSight(weapon) === "scope" && <>
        <mesh position={[0, 0.1, -0.24]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.22, 10]} /><meshStandardMaterial color={palette.metal} metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 0.1, -0.125]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.032, 12]} /><meshStandardMaterial color={palette.lens} metalness={0.65} roughness={0.12} side={2} /></mesh>
        <mesh position={[0.045, 0.1, -0.22]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.016, 0.016, 0.022, 8]} /><meshStandardMaterial color={palette.grip} roughness={0.7} /></mesh>
      </>}
    </>}
    {!w.melee && weaponSight(weapon) === "red-dot" && <mesh position={[0, 0.12, -0.24]}><torusGeometry args={[0.045, 0.012, 6, 12]} /><meshStandardMaterial color={palette.metal} metalness={0.7} roughness={0.3} /></mesh>}
    {!w.melee && weaponSight(weapon) === "iron" && <mesh position={[0, 0.1, -length + 0.05]}><boxGeometry args={[0.015, 0.04, 0.02]} /><meshStandardMaterial color={palette.steel} metalness={0.7} roughness={0.4} /></mesh>}
  </group>;
}
