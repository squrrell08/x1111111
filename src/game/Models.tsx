// Shared procedural character models: titans (in-game + lobby) and the lobby pilot.
import * as THREE from "three";
import type { TitanId } from "./sim";

export const TITAN_COLORS: Record<TitanId, string> = { ion: "#4f7aa8", legion: "#6b6f45", ronin: "#a8553f" };
export const titanScale = (id: TitanId) => (id === "legion" ? 1.15 : id === "ronin" ? 0.9 : 1);

const Metal = ({ c, r = 0.6, m = 0.4 }: { c: string; r?: number; m?: number }) => <meshStandardMaterial color={c} roughness={r} metalness={m} />;

/**
 * Blocky titan, ~4.5 m tall. Child order is relied on by animateTitan:
 * 0 hull, 1 visor, 2 left leg, 3 right leg, 4 left arm, 5 right arm (holds the gun).
 */
export const TitanMesh = ({ ref, shadows, color = "#4f7aa8" }: { ref?: (el: THREE.Group | null) => void; shadows: boolean; color?: string }) => (
  <group ref={ref ?? null}>
    <mesh position={[0, 3.1, 0]} castShadow={shadows}><boxGeometry args={[2.2, 1.6, 1.6]} /><Metal c={color} /></mesh>
    <mesh position={[0, 3.3, -0.82]}><boxGeometry args={[1, 0.3, 0.12]} /><meshStandardMaterial color="#1b1d20" emissive="#5ad1ff" emissiveIntensity={0.9} /></mesh>
    {[-0.6, 0.6].map((x) => (
      <group key={`leg${x}`} position={[x, 2.3, 0]}>
        <mesh position={[0, -0.6, 0]} castShadow={shadows}><boxGeometry args={[0.6, 1.2, 0.7]} /><Metal c="#3d4248" /></mesh>
        <mesh position={[0, -1.6, 0.05]} castShadow={shadows}><boxGeometry args={[0.5, 1.1, 0.6]} /><Metal c="#2d3136" r={0.7} /></mesh>
        <mesh position={[0, -2.2, -0.15]} castShadow={shadows}><boxGeometry args={[0.65, 0.2, 1]} /><Metal c="#24272b" /></mesh>
      </group>
    ))}
    {[-1, 1].map((s) => (
      <group key={`arm${s}`} position={[s * 1.35, 3.6, 0]}>
        <mesh position={[0, 0.1, 0]} castShadow={shadows}><boxGeometry args={[0.7, 0.6, 0.8]} /><Metal c={color} /></mesh>
        <mesh position={[0, -0.6, 0]} castShadow={shadows}><boxGeometry args={[0.45, 1, 0.5]} /><Metal c="#3d4248" /></mesh>
        <mesh position={[s * -0.1, -1.2, -0.45]} castShadow={shadows}><boxGeometry args={[0.45, 0.45, 1]} /><Metal c="#2d3136" /></mesh>
        {s === 1 && <group position={[-0.25, -1.25, -1.1]}>
          <mesh castShadow={shadows}><boxGeometry args={[0.4, 0.5, 1.6]} /><Metal c="#1f2226" m={0.7} /></mesh>
          <mesh position={[0, 0.05, -1.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.15, 0.9, 10]} /><Metal c="#121417" m={0.85} r={0.3} /></mesh>
        </group>}
      </group>
    ))}
  </group>
);

/** Walk cycle: legs swing, arms counter-swing, hull bobs. speed01 is 0 standing to 1 at full run. */
export function animateTitan(m: THREE.Group, phase: number, speed01: number) {
  const [hull, visor, legL, legR, armL, armR] = m.children;
  const a = Math.sin(phase) * 0.55 * speed01, bob = Math.abs(Math.cos(phase)) * 0.15 * speed01;
  if (legL) legL.rotation.x = a; if (legR) legR.rotation.x = -a;
  if (armL) armL.rotation.x = -a * 0.4 - 0.5 * speed01 * 0.3;
  if (armR) armR.rotation.x = a * 0.15;
  if (hull) hull.position.y = 3.1 - bob; if (visor) visor.position.y = 3.3 - bob;
}

/** First-person titan arms: right arm grips the cannon, left arm braces the foregrip. */
export const TitanArms = ({ ref }: { ref?: React.Ref<THREE.Group> }) => (
  <group ref={ref ?? null} visible={false}>
    <group>
      {/* cannon */}
      <mesh position={[0, 0, -0.2]}><boxGeometry args={[0.42, 0.46, 1.5]} /><Metal c="#2b2f34" m={0.65} /></mesh>
      <mesh position={[0, 0.3, -0.1]}><boxGeometry args={[0.3, 0.14, 0.9]} /><Metal c="#3d4248" /></mesh>
      <mesh position={[0, 0.04, -1.25]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.15, 0.9, 12]} /><Metal c="#121417" m={0.85} r={0.3} /></mesh>
      {/* right arm: forearm from below-right into the grip, with knuckle plates */}
      <mesh position={[0.32, -0.35, 0.55]} rotation={[0.5, 0, -0.15]}><boxGeometry args={[0.42, 0.42, 1.2]} /><Metal c="#4b5158" /></mesh>
      <mesh position={[0.2, -0.22, 0.05]}><boxGeometry args={[0.36, 0.3, 0.34]} /><Metal c="#33373c" /></mesh>
      {[0.12, 0.2, 0.28].map((x) => <mesh key={x} position={[x, -0.05, 0.0]}><boxGeometry args={[0.07, 0.12, 0.3]} /><Metal c="#5b6168" /></mesh>)}
      {/* left arm reaching across to the foregrip */}
      <mesh position={[-0.9, -0.5, -0.1]} rotation={[0.3, 0.7, 0.2]}><boxGeometry args={[0.4, 0.4, 1.3]} /><Metal c="#4b5158" /></mesh>
      <mesh position={[-0.32, -0.28, -0.65]}><boxGeometry args={[0.32, 0.28, 0.32]} /><Metal c="#33373c" /></mesh>
    </group>
  </group>
);

/** Lobby pilot: helmet, visor, torso, jump kit, arms holding a rifle, legs. */
export function PilotFigure({ body, visor }: { body: string; visor: string }) {
  return (
    <group>
      <mesh position={[0, 1.72, 0]} castShadow><sphereGeometry args={[0.16, 16, 12]} /><Metal c={body} r={0.4} /></mesh>
      <mesh position={[0, 1.72, -0.12]}><boxGeometry args={[0.24, 0.08, 0.1]} /><meshStandardMaterial color="#111" emissive={visor} emissiveIntensity={1.2} /></mesh>
      <mesh position={[0, 1.3, 0]} castShadow><boxGeometry args={[0.46, 0.55, 0.26]} /><Metal c={body} r={0.5} /></mesh>
      <mesh position={[0, 1.35, 0.2]} castShadow><boxGeometry args={[0.34, 0.4, 0.16]} /><Metal c="#2a2d31" /></mesh>
      <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.4, 0.12, 0.24]} /><Metal c="#24272b" /></mesh>
      {[-0.12, 0.12].map((x) => <group key={x}>
        <mesh position={[x, 0.68, 0]} castShadow><boxGeometry args={[0.16, 0.5, 0.18]} /><Metal c="#2d3136" /></mesh>
        <mesh position={[x, 0.24, 0.02]} castShadow><boxGeometry args={[0.15, 0.48, 0.17]} /><Metal c={body} /></mesh>
        <mesh position={[x, 0.03, -0.04]}><boxGeometry args={[0.16, 0.08, 0.28]} /><Metal c="#1b1d20" /></mesh>
      </group>)}
      <mesh position={[0.3, 1.25, -0.12]} rotation={[0.9, 0, -0.2]} castShadow><boxGeometry args={[0.12, 0.45, 0.12]} /><Metal c={body} /></mesh>
      <mesh position={[-0.26, 1.25, -0.18]} rotation={[1.1, 0, 0.5]} castShadow><boxGeometry args={[0.12, 0.45, 0.12]} /><Metal c={body} /></mesh>
      <group position={[0.05, 1.15, -0.35]} rotation={[0, 0.25, 0]}>
        <mesh><boxGeometry args={[0.08, 0.12, 0.6]} /><Metal c="#1f2226" m={0.7} /></mesh>
        <mesh position={[0, -0.1, 0.05]}><boxGeometry args={[0.06, 0.16, 0.08]} /><Metal c="#1f2226" /></mesh>
      </group>
    </group>
  );
}
