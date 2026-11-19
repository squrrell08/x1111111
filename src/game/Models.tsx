// Shared procedural character models: titans (in-game + lobby), the pilot body and first-person hands.
import * as THREE from "three";
import { WEAPONS, type TitanId } from "./sim";
import { skinById } from "./economy";

export const TITAN_COLORS: Record<TitanId, string> = { ion: "#4f7aa8", legion: "#6b6f45", ronin: "#a8553f" };
export const titanScale = (id: TitanId) => (id === "legion" ? 1.15 : id === "ronin" ? 0.9 : 1);

const Metal = ({ c, r = 0.6, m = 0.4 }: { c: string; r?: number; m?: number }) => <meshStandardMaterial color={c} roughness={r} metalness={m} />;
const Glow = ({ c, i = 1.2 }: { c: string; i?: number }) => <meshStandardMaterial color="#111" emissive={c} emissiveIntensity={i} />;

/** Per-chassis proportions so each titan reads differently at a glance. */
const SHAPE: Record<TitanId, { hull: [number, number, number]; shoulder: [number, number, number]; leg: number; eye: string }> = {
  ion: { hull: [2.1, 1.5, 1.5], shoulder: [0.7, 0.55, 0.8], leg: 0.55, eye: "#5ad1ff" },
  legion: { hull: [2.6, 1.7, 1.9], shoulder: [1.05, 0.8, 1.1], leg: 0.75, eye: "#ffb347" },
  ronin: { hull: [1.7, 1.7, 1.3], shoulder: [0.55, 0.45, 0.65], leg: 0.45, eye: "#ff4d4d" },
};

function TitanGun({ variant, shadows }: { variant: TitanId; shadows: boolean }) {
  if (variant === "legion") return <group>
    <mesh castShadow={shadows}><boxGeometry args={[0.6, 0.6, 1.4]} /><Metal c="#1f2226" m={0.7} /></mesh>
    {[[-0.12, 0.12], [0.12, 0.12], [-0.12, -0.12], [0.12, -0.12]].map(([x, y]) => <mesh key={`${x}${y}`} position={[x!, y!, -1.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 1.2, 8]} /><Metal c="#121417" m={0.85} r={0.3} /></mesh>)}
  </group>;
  if (variant === "ronin") return <group>
    <mesh castShadow={shadows}><boxGeometry args={[0.38, 0.55, 1.1]} /><Metal c="#1f2226" m={0.7} /></mesh>
    <mesh position={[0, 0.05, -0.75]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.22, 0.5, 10]} /><Metal c="#121417" m={0.85} r={0.3} /></mesh>
  </group>;
  return <group>
    <mesh castShadow={shadows}><boxGeometry args={[0.4, 0.5, 1.6]} /><Metal c="#1f2226" m={0.7} /></mesh>
    <mesh position={[0, 0.05, -1.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.15, 0.9, 10]} /><Metal c="#121417" m={0.85} r={0.3} /></mesh>
    <mesh position={[0, 0.3, -0.3]}><boxGeometry args={[0.12, 0.08, 1]} /><Glow c="#5ad1ff" i={1.5} /></mesh>
  </group>;
}

/** Big mechanical hand: palm, four curled fingers and a thumb wrapped around a grip. */
function TitanHand({ c = "#3a3f45" }: { c?: string }) {
  return <group>
    <mesh position={[0.12, 0, 0]}><boxGeometry args={[0.12, 0.3, 0.32]} /><Metal c={c} /></mesh>
    {[-0.105, -0.035, 0.035, 0.105].map((y) => <group key={y} position={[0, y, -0.12]}>
      <mesh><boxGeometry args={[0.22, 0.055, 0.07]} /><Metal c="#5b6168" /></mesh>
      <mesh position={[-0.11, 0, 0.065]}><boxGeometry args={[0.06, 0.055, 0.13]} /><Metal c="#4b5158" /></mesh>
    </group>)}
    <mesh position={[0.01, 0.14, 0.09]} rotation={[0, 0, -0.3]}><boxGeometry args={[0.22, 0.065, 0.09]} /><Metal c="#5b6168" /></mesh>
    <mesh position={[0.19, 0, 0]}><boxGeometry args={[0.04, 0.23, 0.22]} /><Metal c={c} m={0.7} /></mesh>
  </group>;
}

/** A connected forearm from wrist to elbow, shared by external and cockpit rigs. */
function TitanForearm({ start, end, color }: { start: [number, number, number]; end: [number, number, number]; color: string }) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return <group>
    <mesh position={mid} quaternion={q}><boxGeometry args={[0.3, a.distanceTo(b), 0.32]} /><Metal c={color} /></mesh>
    <mesh position={start}><sphereGeometry args={[0.14, 10, 8]} /><Metal c="#3d4248" /></mesh>
  </group>;
}

/** Wraith's broadsword: long blade along -Z from the grip at the origin. */
export function TitanSword({ length = 4.6 }: { length?: number }) {
  return <group>
    <mesh position={[0, 0, 0.35]}><boxGeometry args={[0.16, 0.16, 0.7]} /><Metal c="#1b1d20" /></mesh>
    <mesh position={[0, 0, -0.05]}><boxGeometry args={[0.9, 0.22, 0.18]} /><Metal c="#3a3f45" m={0.8} /></mesh>
    <mesh position={[0, 0, -0.15 - length / 2]}><boxGeometry args={[0.32, 0.55, length]} /><Metal c="#c4ccd4" m={0.95} r={0.15} /></mesh>
    <mesh position={[0, 0.29, -0.15 - length / 2]}><boxGeometry args={[0.03, 0.04, length]} /><Glow c="#ff4d4d" i={1.4} /></mesh>
  </group>;
}
/** Arclight's vortex shield: a glowing translucent disc. */
export function VortexDisc({ r = 1.8 }: { r?: number }) {
  return <mesh><circleGeometry args={[r, 32]} /><meshStandardMaterial color="#5ad1ff" emissive="#5ad1ff" emissiveIntensity={1.2} transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} /></mesh>;
}

function TitanGrip({ variant, shadows }: { variant: TitanId; shadows: boolean }) {
  return <group>
    <TitanGun variant={variant} shadows={shadows} />
    {[0.2, -0.65].map((z) => <mesh key={z} position={[0, -0.4, z]}><boxGeometry args={[0.12, 0.4, 0.16]} /><Metal c="#1f2226" /></mesh>)}
  </group>;
}

/**
 * Titan, ~4.5 m tall, shaped per chassis. Child order is relied on by animateTitan:
 * 0 hull, 1 visor, 2 left leg, 3 right leg, 4 left arm, 5 right arm (holds the gun). Extras follow.
 */
export const TitanMesh = ({ ref, shadows, color, variant = "ion" }: { ref?: (el: THREE.Group | null) => void; shadows: boolean; color?: string; variant?: TitanId }) => {
  const s = SHAPE[variant], col = color ?? TITAN_COLORS[variant];
  return (
    <group ref={ref ?? null}>
      <mesh position={[0, 3.1, 0]} castShadow={shadows}><boxGeometry args={s.hull} /><Metal c={col} /></mesh>
      {variant === "ion"
        ? <mesh position={[0, 3.3, -s.hull[2] / 2 - 0.02]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.1, 20]} /><Glow c={s.eye} /></mesh>
        : variant === "ronin"
          ? <mesh position={[0, 3.35, -s.hull[2] / 2 - 0.05]}><boxGeometry args={[0.16, 0.6, 0.1]} /><Glow c={s.eye} /></mesh>
          : <mesh position={[0, 3.45, -s.hull[2] / 2 - 0.05]}><boxGeometry args={[1.2, 0.14, 0.1]} /><Glow c={s.eye} /></mesh>}
      {[-1, 1].map((side) => (
        <group key={`leg${side}`} position={[side * (s.hull[0] * 0.28), 2.3, 0]}>
          <mesh position={[0, -0.6, 0]} castShadow={shadows}><boxGeometry args={[s.leg + 0.05, 1.2, s.leg + 0.15]} /><Metal c="#3d4248" /></mesh>
          <mesh position={[0, -1.6, 0.05]} castShadow={shadows}><boxGeometry args={[s.leg, 1.1, s.leg + 0.1]} /><Metal c="#2d3136" r={0.7} /></mesh>
          <mesh position={[0, -2.2, -0.15]} castShadow={shadows}><boxGeometry args={[s.leg + 0.15, 0.2, 1]} /><Metal c="#24272b" /></mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={`arm${side}`} position={[side * (s.hull[0] / 2 + s.shoulder[0] / 2), 3.6, 0]}>
          <mesh position={[0, 0.1, 0]} castShadow={shadows}><boxGeometry args={s.shoulder} /><Metal c={col} /></mesh>
          <mesh position={[0, -0.6, 0]} castShadow={shadows}><boxGeometry args={[0.45, 1, 0.5]} /><Metal c="#3d4248" /></mesh>
          <TitanForearm start={[0, -0.95, 0]} end={[-side * 0.1, -1.25, -0.32]} color={col} />
          <group position={[-side * 0.1, -1.25, -0.4]} scale={[side, 1, 1]}><TitanHand c={col} /></group>
          {side === 1 && <group name="extgun" position={[-0.1, -0.85, -0.6]}><TitanGrip variant={variant} shadows={shadows} /></group>}
          {side === 1 && variant === "ronin" && <group name="bigsword" visible={false} position={[-0.1, -1.25, -0.4]} rotation={[0.9, 0, 0]}><TitanSword /></group>}
        </group>
      ))}
      {variant === "ion" && <group name="vortex" visible={false} position={[0.6, 3, -1.8]}><VortexDisc /></group>}
      {/* chassis extras */}
      {variant === "ion" && [-1, 1].map((side) => <mesh key={`fin${side}`} position={[side * 0.7, 4.05, 0.3]} rotation={[0.4, 0, side * -0.3]}><boxGeometry args={[0.12, 0.7, 0.5]} /><Metal c={col} /></mesh>)}
      {variant === "legion" && <>
        <mesh position={[0, 3.1, 1.15]}><boxGeometry args={[1.8, 1.2, 0.4]} /><Metal c="#2d3136" /></mesh>
        {[-1, 1].map((side) => <mesh key={`plate${side}`} position={[side * 1.85, 4.15, 0]}><boxGeometry args={[1.2, 0.25, 1.3]} /><Metal c={col} /></mesh>)}
      </>}
      {variant === "ronin" && <>
        <group position={[0.3, 3.4, 0.8]} rotation={[0, 0, 0.5]}>
          <mesh><boxGeometry args={[0.18, 3, 0.05]} /><Metal c="#b8c0c8" m={0.9} r={0.2} /></mesh>
          <mesh position={[0, -1.7, 0]}><boxGeometry args={[0.14, 0.5, 0.12]} /><Metal c="#1b1d20" /></mesh>
        </group>
        <mesh position={[0, 4.05, 0]}><boxGeometry args={[0.5, 0.4, 0.5]} /><Metal c={col} /></mesh>
      </>}
    </group>
  );
};

/** Walk cycle: legs swing, arms counter-swing, hull bobs. speed01 is 0 standing to 1 at full run. */
export function animateTitan(m: THREE.Group, phase: number, speed01: number) {
  const [hull, visor, legL, legR, armL, armR] = m.children;
  const a = Math.sin(phase) * 0.55 * speed01, bob = Math.abs(Math.cos(phase)) * 0.15 * speed01;
  if (legL) legL.rotation.x = a; if (legR) legR.rotation.x = -a;
  if (armL) armL.rotation.x = -a * 0.4 - 0.5 * speed01 * 0.3;
  if (armR) armR.rotation.x = a * 0.15;
  if (hull) hull.position.y = 3.1 - bob;
  if (visor) { visor.userData['baseY'] ??= visor.position.y; visor.position.y = (visor.userData['baseY'] as number) - bob; }
}

/** First-person titan arms. children[0] is moved by the scene; its children are per-chassis variants named by TitanId. */
export const TitanArms = ({ ref }: { ref?: React.Ref<THREE.Group> }) => (
  <group ref={ref ?? null} visible={false}>
    <group>
      {(["ion", "legion", "ronin"] as const).map((v) => (
        <group key={v} name={v} visible={v === "ion"}>
          <group name="fpgun"><TitanGrip variant={v} shadows={false} /></group>
          {v === "ronin" && <group name="fpsword" visible={false} position={[0, -0.4, 0.2]}><TitanSword length={5} /></group>}
          {v === "ion" && <group name="fpvortex" visible={false} position={[-0.4, 0.6, -2.4]}><VortexDisc r={2.6} /></group>}
          {/* right forearm into a gripping hand under the gun */}
          <TitanForearm start={[0.2, -0.4, 0.22]} end={[0.55, -0.8, 1.05]} color={TITAN_COLORS[v]} />
          {/* elbow + upper arm running back past the camera so the whole arm reads at wide FOV */}
          <TitanForearm start={[0.55, -0.8, 1.05]} end={[1.5, -1.7, 3.6]} color={TITAN_COLORS[v]} />
          <mesh position={[1.5, -1.7, 3.6]}><boxGeometry args={[0.8, 0.6, 0.9]} /><Metal c={TITAN_COLORS[v]} /></mesh>
          <group position={[0, -0.4, 0.2]}><TitanHand c={TITAN_COLORS[v]} /></group>
          {/* left forearm reaching across to brace the front of the gun */}
          <TitanForearm start={[-0.2, -0.4, -0.65]} end={[-1.2, -0.75, 0.65]} color={TITAN_COLORS[v]} />
          <TitanForearm start={[-1.2, -0.75, 0.65]} end={[-2.1, -1.7, 3.4]} color={TITAN_COLORS[v]} />
          <mesh position={[-2.1, -1.7, 3.4]}><boxGeometry args={[0.8, 0.6, 0.9]} /><Metal c={TITAN_COLORS[v]} /></mesh>
          <group position={[0, -0.4, -0.65]} scale={[-1, 1, 1]}><TitanHand c={TITAN_COLORS[v]} /></group>
        </group>
      ))}
    </group>
  </group>
);

const GLOVE = "#2a2d31";
/** Gloved hand with fingers curled forward; wraps a grip pointing along -Z. */
function Glove() {
  return <group>
    <mesh><boxGeometry args={[0.07, 0.085, 0.09]} /><Metal c={GLOVE} r={0.8} m={0.1} /></mesh>
    <mesh position={[0.045, 0.0, -0.025]}><boxGeometry args={[0.03, 0.075, 0.07]} /><Metal c="#33373c" r={0.8} m={0.1} /></mesh>
    <mesh position={[-0.035, 0.03, -0.03]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.025, 0.06, 0.03]} /><Metal c={GLOVE} r={0.8} m={0.1} /></mesh>
  </group>;
}
/** Sleeve running from the hand back toward the camera edge. */
const Forearm = ({ pos, rot, color }: { pos: [number, number, number]; rot: [number, number, number]; color: string }) => (
  <group position={pos} rotation={rot}>
    <mesh><boxGeometry args={[0.075, 0.075, 0.3]} /><Metal c={color} r={0.7} m={0.2} /></mesh>
    <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.08, 0.025, 0.18]} /><Metal c={color} r={0.5} m={0.3} /></mesh>
    {/* elbow + upper arm running back past the camera edge so the whole arm reads at wide FOV */}
    <mesh position={[0, 0, 0.17]}><sphereGeometry args={[0.048, 10, 8]} /><Metal c="#33373c" r={0.8} m={0.1} /></mesh>
    <group position={[0, 0, 0.17]} rotation={[-0.55, 0, 0]}>
      <mesh position={[0, 0, 0.26]}><boxGeometry args={[0.09, 0.09, 0.52]} /><Metal c={color} r={0.7} m={0.2} /></mesh>
      <mesh position={[0, 0.05, 0.2]}><boxGeometry args={[0.095, 0.025, 0.28]} /><Metal c={color} r={0.5} m={0.3} /></mesh>
    </group>
  </group>
);

/** First-person pilot hands, positioned around the held weapon (same local space as WeaponModel). */
export function PilotHands({ weapon, skin = "default" }: { weapon: number; skin?: string }) {
  const color = skinById(skin).body;
  const w = WEAPONS[weapon]; if (!w) return null;
  const length = w.cls === "Railgun" ? 1.2 : w.cls === "Sniper rifle" ? 1.35 : w.cls === "Shotgun" ? 0.75 : w.cls === "Pistol" || w.cls === "Revolver" ? 0.3 : w.cls === "SMG" ? 0.45 : 0.65;
  const pistol = w.cls === "Pistol" || w.cls === "Revolver";
  if (w.melee) return <group>
    <group position={[0, 0, 0.08]}><Glove /></group>
    <Forearm color={color} pos={[0.02, -0.1, 0.18]} rot={[1.0, 0, 0]} />
  </group>;
  const gripY = w.rocket ? -0.18 : -0.12, gripZ = w.rocket ? -0.05 : -0.06;
  const frontZ = w.rocket ? -0.45 : pistol ? -0.02 : -Math.min(length * 0.6, 0.55);
  return <group>
    <group position={[0.005, gripY, gripZ]}><Glove /></group>
    <Forearm color={color} pos={[0.03, gripY - 0.1, gripZ + 0.12]} rot={[1.1, 0.15, 0]} />
    {pistol
      ? <group position={[-0.05, gripY - 0.01, gripZ + 0.01]} rotation={[0, 0, 0.3]}><Glove /></group>
      : <group position={[-0.01, w.rocket ? -0.16 : -0.08, frontZ]}><Glove /></group>}
    <Forearm color={color} pos={pistol ? [-0.08, gripY - 0.1, gripZ + 0.12] : [-0.06, -0.18, frontZ + 0.1]} rot={pistol ? [1.1, -0.3, 0] : [1.0, -0.4, 0]} />
  </group>;
}

/** Titanfall-style pilot: helmet with wide visor, armored torso, jump kit with thrusters, padded limbs. */
export function PilotFigure({ body, visor, armed = true, shadows = true }: { body: string; visor: string; armed?: boolean; shadows?: boolean }) {
  const dark = "#25282c", mid = "#3a3f45";
  return (
    <group>
      {/* helmet + visor + rebreather */}
      <mesh position={[0, 1.7, 0]} castShadow={shadows}><boxGeometry args={[0.26, 0.28, 0.28]} /><Metal c={dark} r={0.4} /></mesh>
      <mesh position={[0, 1.72, -0.145]}><boxGeometry args={[0.24, 0.09, 0.03]} /><Glow c={visor} i={1.6} /></mesh>
      <mesh position={[0, 1.6, -0.14]}><boxGeometry args={[0.12, 0.08, 0.06]} /><Metal c={mid} /></mesh>
      <mesh position={[0.15, 1.75, 0.05]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.02, 0.18, 0.02]} /><Metal c={mid} /></mesh>
      {/* torso, chest rig, shoulder pads */}
      <mesh position={[0, 1.3, 0]} castShadow={shadows}><boxGeometry args={[0.44, 0.55, 0.24]} /><Metal c={body} r={0.55} /></mesh>
      <mesh position={[0, 1.33, -0.13]}><boxGeometry args={[0.34, 0.3, 0.05]} /><Metal c={dark} /></mesh>
      {[-1, 1].map((s) => <mesh key={`sh${s}`} position={[s * 0.27, 1.5, 0]} castShadow={shadows}><boxGeometry args={[0.15, 0.12, 0.26]} /><Metal c={mid} /></mesh>)}
      {/* jump kit with twin thrusters */}
      <mesh position={[0, 1.3, 0.19]} castShadow={shadows}><boxGeometry args={[0.36, 0.42, 0.14]} /><Metal c={dark} /></mesh>
      {[-0.1, 0.1].map((x) => <group key={`jk${x}`}>
        <mesh position={[x, 1.08, 0.22]}><cylinderGeometry args={[0.045, 0.06, 0.12, 8]} /><Metal c="#15171a" m={0.8} /></mesh>
        <mesh position={[x, 1.02, 0.22]}><cylinderGeometry args={[0.03, 0.03, 0.01, 8]} /><Glow c={visor} i={0.8} /></mesh>
      </group>)}
      {/* belt */}
      <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.42, 0.1, 0.26]} /><Metal c="#1b1d20" /></mesh>
      {/* legs with knee pads and boots */}
      {[-0.11, 0.11].map((x) => <group key={x} name={x < 0 ? "legL" : "legR"} position={[0, 0.95, 0]}><group position={[0, -0.95, 0]}>
        <mesh position={[x, 0.7, 0]} castShadow={shadows}><boxGeometry args={[0.16, 0.5, 0.18]} /><Metal c={body} /></mesh>
        <mesh position={[x, 0.45, -0.09]}><boxGeometry args={[0.14, 0.12, 0.05]} /><Metal c={mid} /></mesh>
        <mesh position={[x, 0.24, 0.0]} castShadow={shadows}><boxGeometry args={[0.14, 0.42, 0.16]} /><Metal c={dark} /></mesh>
        <mesh position={[x, 0.04, -0.04]}><boxGeometry args={[0.16, 0.08, 0.28]} /><Metal c="#15171a" /></mesh>
      </group></group>)}
      {/* arms forward holding a weapon */}
      <mesh position={[0.28, 1.22, -0.14]} rotation={[0.9, 0, -0.2]} castShadow={shadows}><boxGeometry args={[0.11, 0.42, 0.11]} /><Metal c={body} /></mesh>
      <mesh position={[-0.24, 1.22, -0.2]} rotation={[1.1, 0, 0.5]} castShadow={shadows}><boxGeometry args={[0.11, 0.42, 0.11]} /><Metal c={body} /></mesh>
      {armed && <group position={[0.05, 1.15, -0.35]} rotation={[0, 0.25, 0]}>
        <mesh><boxGeometry args={[0.08, 0.12, 0.6]} /><Metal c="#1f2226" m={0.7} /></mesh>
        <mesh position={[0, -0.1, 0.05]}><boxGeometry args={[0.06, 0.16, 0.08]} /><Metal c="#1f2226" /></mesh>
      </group>}
    </group>
  );
}

/** Pilot run cycle: legs swing from the hips, torso bobs. speed01 is 0 standing to 1 at full sprint; air tucks the legs. */
export function animatePilot(m: THREE.Object3D, phase: number, speed01: number, airborne: boolean) {
  const l = m.getObjectByName("legL"), r = m.getObjectByName("legR");
  const a = airborne ? 0.5 : Math.sin(phase) * 0.8 * speed01;
  if (l) l.rotation.x = airborne ? -0.6 : a;
  if (r) r.rotation.x = airborne ? 0.3 : -a;
  m.position.y = airborne ? 0 : Math.abs(Math.cos(phase)) * 0.05 * speed01;
  m.rotation.x = -0.12 * speed01;
}
