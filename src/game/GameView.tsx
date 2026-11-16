import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MAP_ROTATION, createGame, step, resetRound, WEAPONS, TUNING, DEFAULT_LOADOUT, LOADOUT_SLOTS, SLOT_WEAPONS, normalizeLoadout, normalizeGadget, equipAttachments, weaponStats, equipGadget, weaponForSlot, isCloaked, scannedBy, GADGETS, isAiming, weaponSight, isScoped, aimingFov, MAP_NAMES, nextMap, TITANS, titanById, titanWeapon, canEmbark, type TitanId, type MapId, type Gadget, type Loadout, type Game, type Input, type Box } from "./sim";
import { supabase } from "@/integrations/supabase/client";
import { kdRatio, accountEmail, usernameError, guestName, profileFromRow, GUEST_LOADOUT, GUEST_GADGET, type Profile } from "./account";
import { levelFromXp, levelProgress, weaponUnlocked, XP_PER_KILL, MAX_LEVEL } from "./progression";
import { applyAttachments, ATTACHMENTS, SLOT_LABEL, attachmentSlotsFor, attachmentFits, attachmentDesc, attachmentById, type Attachments } from "./attachments";
import { SKINS, skinById, matchReward, normalizeWallet, equipSkin, DEFAULT_WALLET, type Wallet } from "./economy";
import WeaponModel from "./WeaponModel";
import { NetSession, listLobbies, lobbyLabel, MAX_PLAYERS, type LobbyInfo } from "./net";
import { AdminPanel } from "./AdminPanel";
import { Button } from "@/components/ui/button";

import { ACTIONS, DEFAULT_BINDS, swapBinding, actionHeld, keyLabel, type Action, type Binds } from "./bindings";

let binds: Binds = { ...DEFAULT_BINDS };
type Settings = { titan: TitanId; gadget: Gadget; binds: Binds; fov: number; sens: number; crossColor: string; crossSize: number; crossGap: number;
  shadows: boolean; textures: boolean; antialias: boolean; envLight: boolean; renderScale: number; fog: boolean };
const DEFAULTS: Settings = { titan: "ion", gadget: "grapple", binds: DEFAULT_BINDS, fov: 100, sens: 1, crossColor: "#ffd23f", crossSize: 7, crossGap: 4,
  shadows: true, textures: true, antialias: true, envLight: true, renderScale: 1.5, fog: true };
const PERFORMANCE: Partial<Settings> = { shadows: false, textures: false, antialias: false, envLight: false, renderScale: 0.75, fog: false };
const KIND_COLORS = { floor: "#5a5d61", wall: "#8b8f94", bridge: "#d9a21b", booth: "#c8ccd0" } as const;

const keys = new Set<string>();
const mouse = { dx: 0, dy: 0 };

function stripeTexture(base: string, stripe: string, ribs: boolean) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  x.fillStyle = stripe;
  if (ribs) for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 5, 128);
  else { for (let i = 0; i < 128; i += 32) { x.fillRect(i, 0, 1, 128); x.fillRect(0, i, 128, 1); } }
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; x.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const CONTAINER_COLORS = ["#b5452c", "#2f6b8a", "#c9902e", "#4d7a4a", "#7c7f86"] as const;

function MapMesh({ boxes, textures, shadows }: { boxes: Box[]; textures: boolean; shadows: boolean }) {
  const tex = useMemo(() => ({
    floor: stripeTexture("#5a5d61", "#4a4c50", false),
    wall: stripeTexture("#8b8f94", "#777b80", false),
    bridge: stripeTexture("#d9a21b", "#2b2b2b", true),
    booth: stripeTexture("#c8ccd0", "#a8acb0", false),
    container: CONTAINER_COLORS.map((c) => stripeTexture(c, "rgba(0,0,0,0.25)", true)),
  }), []);
  return (
    <group>
      {boxes.map((b, i) => {
        const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
        const color = b.kind === "container" ? CONTAINER_COLORS[i % 5]! : KIND_COLORS[b.kind as keyof typeof KIND_COLORS] ?? "#888888";
        let map: THREE.Texture | null = null;
        if (textures) {
          map = (b.kind === "container" ? tex.container[i % 5]! : tex[b.kind as keyof typeof KIND_COLORS]).clone(); map.needsUpdate = true;
          map.repeat.set(Math.max(sx, sz) / (b.kind === "floor" ? 4 : 3), b.kind === "floor" ? sz / 4 : sy / 3);
        }
        return (
          <mesh key={i} position={[(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[sx, sy, sz]} />
            <meshStandardMaterial key={textures ? "t" : "c"} map={map} color={textures ? "#ffffff" : color} roughness={b.kind === "container" ? 0.6 : 0.85} metalness={b.kind === "container" ? 0.3 : 0.05} />
          </mesh>
        );
      })}
    </group>
  );
}

function Scene({ game, settings, onReady }: { game: React.MutableRefObject<Game>; settings: Settings; onReady: () => void }) {
  const { camera, gl } = useThree();
  const bots = useRef<(THREE.Group | null)[]>([]);
  const tracers = useRef<(THREE.Mesh | null)[]>([]);
  const rockets = useRef<(THREE.Group | null)[]>([]);
  const blasts = useRef<(THREE.Mesh | null)[]>([]);
  const nades = useRef<(THREE.Mesh | null)[]>([]);
  const gun = useRef<THREE.Group>(null);
  const rope = useRef<THREE.Mesh>(null);
  const ready = useRef(false);
  const tilt = useRef(0);
  const eyeHeight = useRef(TUNING.EYE);
  const titans = useRef<(THREE.Group | null)[]>([]);
  const titanArm = useRef<THREE.Group>(null);

  useFrame((_, rawDt) => {
    const g = game.current;
    const dt = Math.min(rawDt, 0.05);
    const p = g.fighters[0]!;
    const on = (a: Action) => actionHeld(settings.binds, keys, a), k = (a: Action) => (on(a) ? 1 : 0);
    const aimHeld = on("aim");
    // look
    const s = 0.0022 * settings.sens * (isAiming(p, aimHeld) ? aimingFov(p, aimHeld, settings.fov) / settings.fov : 1);
    p.yaw -= mouse.dx * s; p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch - mouse.dy * s));
    mouse.dx = mouse.dy = 0;
    const num = (["slot1", "slot2", "slot3"] as const).findIndex(on);
    const inp: Input = {
      fwd: k("forward") - k("back"), right: k("right") - k("left"), jump: on("jump"),
      fire: on("shoot"), reload: on("reload"), weapon: weaponForSlot(p, num),
      slide: on("slide"), gadget: on("grapple"), titan: on("titan"), sprint: on("sprint") && !isAiming(p, aimHeld),
    };
    step(g, inp, dt);

    const cam = camera as THREE.PerspectiveCamera;
    const fov = aimingFov(p, aimHeld, settings.fov);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    gl.domElement.dataset['aimFov'] = String(fov);
    eyeHeight.current += ((p.inTitan ? TUNING.TITAN_EYE : p.sliding ? TUNING.SLIDE_EYE : TUNING.EYE) - eyeHeight.current) * (1 - Math.exp(-(p.inTitan ? 6 : 18) * dt));
    cam.position.set(p.pos.x, p.pos.y + eyeHeight.current, p.pos.z);
    const targetTilt = p.wallNormal ? (() => {
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); // camera right
      return -(p.wallNormal.x * rx + p.wallNormal.z * rz) * 0.18;
    })() : 0;
    tilt.current += (targetTilt - tilt.current) * (1 - Math.exp(-10 * dt));
    cam.rotation.set(Math.max(-1.5, Math.min(1.5, p.pitch + p.recoil.pitch)), p.yaw + p.recoil.yaw, tilt.current, "YXZ");

    const lerpK = 1 - Math.exp(-12 * dt);
    g.fighters.slice(1).forEach((f, i) => {
      if (f.remote && f.target) {
        const tg = f.target;
        if (Math.hypot(tg.x - f.pos.x, tg.y - f.pos.y, tg.z - f.pos.z) > 5) f.pos = { ...tg };
        else { f.pos.x += (tg.x - f.pos.x) * lerpK; f.pos.y += (tg.y - f.pos.y) * lerpK; f.pos.z += (tg.z - f.pos.z) * lerpK; }
      }
      const m = bots.current[i]; if (!m) return;
      m.visible = f.alive && !f.inTitan; m.position.set(f.pos.x, f.pos.y, f.pos.z); m.rotation.y = f.yaw;
      m.scale.y = f.sliding ? TUNING.SLIDE_HEIGHT / TUNING.HEIGHT : 1;
      // cloak hides the body behind a faint shimmer; an active scan shows enemies through walls
      const cloaked = isCloaked(g, f), scanned = scannedBy(g, p, f);
      m.children.forEach((c, ci) => { c.visible = ci < 3 ? !cloaked : ci === 3 ? cloaked && !scanned : scanned; });
    });
    // titans: falling from the sky, parked, or piloted (the local pilot's own titan is hidden while inside)
    g.fighters.forEach((f, i) => {
      const m = titans.current[i]; if (!m) return;
      const t = f.titan;
      m.visible = !!t && !(i === 0 && f.inTitan);
      if (!t) return;
      const src = f.inTitan ? f.pos : t.pos, drop = Math.max(0, t.landAt - g.time) * 40;
      m.position.set(src.x, src.y + drop, src.z); m.rotation.y = f.inTitan ? f.yaw : t.yaw;
      const spec = titanById(f.titanId);
      m.scale.set(spec.id === "legion" ? 1.15 : spec.id === "ronin" ? 0.9 : 1, 1, spec.id === "legion" ? 1.15 : spec.id === "ronin" ? 0.9 : 1);
      const body = m.children[0] as THREE.Mesh | undefined;
      if (body) (body.material as THREE.MeshStandardMaterial).color.set(TITAN_COLORS[spec.id]);
    });
    tracers.current.forEach((m, i) => {
      if (!m) return; const t = g.tracers[i];
      m.visible = !!t; if (!t) return;
      const a = new THREE.Vector3(t.from.x, t.from.y, t.from.z), b = new THREE.Vector3(t.to.x, t.to.y, t.to.z);
      m.position.copy(a).lerp(b, 0.5); m.scale.set(1, 1, a.distanceTo(b)); m.lookAt(b);
    });
    if (rope.current) {
      rope.current.visible = !!p.grapple;
      if (p.grapple) {
        const a = new THREE.Vector3(p.pos.x, p.pos.y + eyeHeight.current - 0.35, p.pos.z), b2 = new THREE.Vector3(p.grapple.x, p.grapple.y, p.grapple.z);
        rope.current.position.copy(a).lerp(b2, 0.5); rope.current.scale.set(1, 1, a.distanceTo(b2)); rope.current.lookAt(b2);
      }
    }
    rockets.current.forEach((m, i) => {
      if (!m) return;
      const r = g.rockets[i]; m.visible = !!r;
      if (!r) return;
      m.position.set(r.pos.x, r.pos.y, r.pos.z);
      m.lookAt(r.pos.x + r.dir.x, r.pos.y + r.dir.y, r.pos.z + r.dir.z);
    });
    nades.current.forEach((m, i) => {
      if (!m) return; const n = g.grenades[i]; m.visible = !!n;
      if (n) m.position.set(n.pos.x, n.pos.y, n.pos.z);
    });
    blasts.current.forEach((m, i) => {
      if (!m) return;
      const e = g.explosions[i]; m.visible = !!e;
      if (!e) return;
      const age = Math.max(0, (g.time - e.t) / 0.35);
      m.position.set(e.pos.x, e.pos.y, e.pos.z); m.scale.setScalar(e.radius * (0.2 + age * 0.8));
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - age) * 0.7;
    });
    if (gun.current) {
      gun.current.position.copy(cam.position); gun.current.quaternion.copy(cam.quaternion);
      const kick = Math.min(0.25, Math.max(0, p.nextShot - g.time)) * 2;
      const bob = Math.sin(g.time * 12) * 0.015 * Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9) * (p.grounded ? 1 : 0);
      const reloadDip = p.reloadUntil ? 0.25 : 0;
      const held = gun.current.children[0];
      const melee = WEAPONS[p.weapon]?.melee;
      const swing = melee ? Math.sin(Math.min(1, Math.max(0, (p.nextShot - g.time) / 0.6)) * Math.PI) : 0;
      if (held) {
        const aiming = isAiming(p, aimHeld);
        const hipX = Math.min(0.28, cam.aspect * 0.18);
        const target = new THREE.Vector3(aiming && !melee ? 0 : hipX - swing * 0.12, (aiming && !melee ? -0.12 : -0.26) - (aiming ? bob * 0.15 : bob) - reloadDip, -0.55 + (melee ? -swing * 0.25 : kick * 0.2));
        held.position.lerp(target, 1 - Math.exp(-20 * dt));
        held.rotation.z = melee ? -swing * 0.5 : 0;
      }
      gun.current.visible = p.alive && !p.inTitan && !isScoped(p, aimHeld);
    }
    if (titanArm.current) {
      titanArm.current.visible = p.alive && p.inTitan;
      titanArm.current.position.copy(cam.position); titanArm.current.quaternion.copy(cam.quaternion);
      const kick = Math.min(0.1, Math.max(0, p.titanNextShot - g.time));
      const arm = titanArm.current.children[0];
      if (arm) arm.position.set(0.9, -0.9 - (p.titanReloadUntil ? 0.4 : 0), -1.6 + kick * 2);
    }
    if (!ready.current) { ready.current = true; gl.domElement.parentElement?.setAttribute("data-scene-ready", "1"); onReady(); }
  });

  return (
    <>
      <color attach="background" args={["#a9b8c4"]} />
      {settings.fog && <fog attach="fog" args={["#a9b8c4", 50, 170]} />}
      <hemisphereLight args={["#dfe9f2", "#4a4036", 0.6]} />
      <directionalLight position={[40, 60, 20]} intensity={settings.envLight ? 2.2 : 2.8} color="#fff1d6" castShadow={settings.shadows} shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-100} shadow-camera-right={100} shadow-camera-top={100} shadow-camera-bottom={-100} shadow-camera-far={200} />
      {settings.envLight ? <Environment resolution={64}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} />
        <Lightformer intensity={1} color="#ffc98a" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment> : <ambientLight intensity={0.5} />}
      <MapMesh boxes={game.current.boxes} textures={settings.textures} shadows={settings.shadows} />
      {game.current.fighters.slice(1).map((f, i) => (
        <group key={f.id} ref={(el) => { bots.current[i] = el; }}>
          <mesh position={[0, 0.85, 0]} castShadow={settings.shadows}>
            <capsuleGeometry args={[0.38, 1, 4, 10]} />
            <meshStandardMaterial color={skinById(f.skin).body} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.55, -0.3]}>
            <boxGeometry args={[0.5, 0.14, 0.12]} />
            <meshStandardMaterial color="#1b1d20" emissive={skinById(f.skin).visor} emissiveIntensity={0.6} />
          </mesh>
          <group position={[0.3, 1.1, -0.3]} scale={0.65}><Suspense fallback={null}><WeaponModel weapon={f.weapon} textures={settings.textures} /></Suspense></group>
          <mesh position={[0, 0.85, 0]} visible={false}>
            <capsuleGeometry args={[0.4, 1, 4, 10]} />
            <meshStandardMaterial color="#cfe8ff" transparent opacity={0.08} roughness={0.1} metalness={0.9} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.85, 0]} visible={false} renderOrder={10}>
            <capsuleGeometry args={[0.42, 1, 4, 10]} />
            <meshBasicMaterial color="#ff3b30" transparent opacity={0.55} depthTest={false} depthWrite={false} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={i} ref={(el) => { tracers.current[i] = el; }} visible={false}>
          <boxGeometry args={[0.025, 0.025, 1]} />
          <meshBasicMaterial color="#ffe08a" transparent opacity={0.8} />
        </mesh>
      ))}
      {Array.from({ length: 16 }).map((_, i) => (
        <group key={`rocket-${i}`} ref={(el) => { rockets.current[i] = el; }} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.07, 0.25, 4, 8]} /><meshStandardMaterial metalness={0.7} roughness={0.3} /></mesh>
          <mesh position={[0, 0, -0.22]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color={CONTAINER_COLORS[2]} /></mesh>
        </group>
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={`nade-${i}`} ref={(el) => { nades.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color="#5ad1ff" emissive="#5ad1ff" emissiveIntensity={0.8} />
        </mesh>
      ))}
      {Array.from({ length: 16 }).map((_, i) => (
        <mesh key={`blast-${i}`} ref={(el) => { blasts.current[i] = el; }} visible={false}>
          <sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color={CONTAINER_COLORS[2]} transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ))}
      <mesh ref={rope} visible={false}>
        <boxGeometry args={[0.03, 0.03, 1]} />
        <meshBasicMaterial color="#2b2b2b" />
      </mesh>
      {game.current.fighters.map((f, i) => <TitanMesh key={`titan-${f.id}`} ref={(el) => { titans.current[i] = el; }} shadows={settings.shadows} />)}
      <group ref={titanArm} visible={false}>
        <group>
          <mesh><boxGeometry args={[0.5, 0.5, 1.6]} /><meshStandardMaterial color="#3d4248" metalness={0.6} roughness={0.4} /></mesh>
          <mesh position={[0, 0.05, -1.1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.14, 1, 10]} /><meshStandardMaterial color="#1b1d20" metalness={0.8} roughness={0.3} /></mesh>
        </group>
      </group>
      <group ref={gun}>
        <group>
          <Suspense fallback={null}><WeaponModel weapon={game.current.fighters[0]?.weapon ?? 0} textures={settings.textures} /></Suspense>
        </group>
      </group>
    </>
  );
}

const TITAN_COLORS: Record<TitanId, string> = { ion: "#4f7aa8", legion: "#6b6f45", ronin: "#a8553f" };
/** Blocky procedural titan, ~4.5 m tall; first child is the hull so its colour can follow the chassis. */
const TitanMesh = ({ ref, shadows }: { ref: (el: THREE.Group | null) => void; shadows: boolean }) => (
  <group ref={ref} visible={false}>
    <mesh position={[0, 3.1, 0]} castShadow={shadows}><boxGeometry args={[2.2, 1.6, 1.6]} /><meshStandardMaterial color="#4f7aa8" roughness={0.6} metalness={0.4} /></mesh>
    <mesh position={[0, 3.3, -0.85]}><boxGeometry args={[1, 0.3, 0.12]} /><meshStandardMaterial color="#1b1d20" emissive="#5ad1ff" emissiveIntensity={0.8} /></mesh>
    {[-0.6, 0.6].map((x) => <mesh key={x} position={[x, 1.15, 0]} castShadow={shadows}><boxGeometry args={[0.55, 2.3, 0.7]} /><meshStandardMaterial color="#2d3136" roughness={0.7} /></mesh>)}
    {[-1.4, 1.4].map((x) => <mesh key={x} position={[x, 2.9, -0.2]} castShadow={shadows}><boxGeometry args={[0.5, 1.6, 0.5]} /><meshStandardMaterial color="#3d4248" roughness={0.6} /></mesh>)}
    <mesh position={[1.4, 2.3, -1]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.18, 0.22, 1.4, 10]} /><meshStandardMaterial color="#1b1d20" metalness={0.8} roughness={0.3} /></mesh>
  </group>
);

const GADGET_NAMES: Record<Gadget, string> = { grapple: "Grapple", stim: "Stim", cloak: "Cloak", scanner: "Pulse Scanner", impulse: "Impulse Nade", none: "None" };

function fmt(t: number) { const s = Math.max(0, Math.ceil(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

export default function GameView() {
  const game = useRef<Game>(createGame());
  const [, force] = useState(0);
  const [screen, setScreen] = useState<"menu" | "playing" | "paused">("menu");
  const [tab, setTab] = useState<"play" | "loadout" | "skins" | "settings" | "account" | "admin">("play");
  const [isAdmin, setIsAdmin] = useState(false);
  const [lobbies, setLobbies] = useState<LobbyInfo[] | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [loadout, setLoadout] = useState<Loadout>({ ...DEFAULT_LOADOUT });
  const [showBoard, setShowBoard] = useState(false);
  const [wallet, setWalletState] = useState<Wallet>(DEFAULT_WALLET);
  const [open, setOpen] = useState<string | null>(null);
  const [lastReward, setLastReward] = useState(0);
  const rewarded = useRef("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authUser, setAuthUser] = useState(""); const [authPass, setAuthPass] = useState(""); const [authMsg, setAuthMsg] = useState("");
  const [name, setName] = useState("Player");
  const guestCallsign = useRef("Pilot-000");
  const applyProfile = (pr: Profile | null) => {
    setProfile(pr);
    if (pr) { setWalletState(pr.wallet); setLoadout(pr.loadout); setName(pr.displayName); setSettings((st) => ({ ...st, gadget: pr.gadget })); }
    else { setWalletState(DEFAULT_WALLET); setLoadout({ ...GUEST_LOADOUT }); setName(guestCallsign.current); setSettings((st) => ({ ...st, gadget: GUEST_GADGET })); }
  };
  const loadProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { applyProfile(null); setIsAdmin(false); return; }
    void supabase.rpc("is_admin").then(({ data: a }) => setIsAdmin(a === true));
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    applyProfile(data ? profileFromRow(data) : null);
  };
  const savePlayer = async (over: { name?: string; equipped?: string; loadout?: Loadout; gadget?: Gadget }) => {
    if (!profile) return;
    const { data } = await supabase.rpc("save_player", { _display_name: over.name ?? name, _equipped: over.equipped ?? wallet.equipped, _loadout: over.loadout ?? loadout, _gadget: over.gadget ?? settings.gadget });
    if (data) setProfile(profileFromRow(data));
  };
  const setAttachment = async (weapon: number, slot: string, id: string | null) => {
    if (!profile) return;
    const cur = { ...(profile.attachments[weapon] ?? {}) } as Record<string, string>;
    if (id) cur[slot] = id; else delete cur[slot];
    const next: Attachments = { ...profile.attachments, [weapon]: cur };
    setProfile({ ...profile, attachments: next });
    const { data } = await supabase.rpc("save_attachments", { _att: next });
    if (data) setProfile(profileFromRow(data));
  };
  const submitAuth = async () => {
    const err = usernameError(authUser); if (err) { setAuthMsg(err); return; }
    if (authPass.length < 6) { setAuthMsg("Password must be at least 6 characters"); return; }
    setAuthMsg("…");
    const email = accountEmail(authUser);
    const res = authMode === "signup"
      ? await supabase.auth.signUp({ email, password: authPass, options: { data: { username: authUser.trim() } } })
      : await supabase.auth.signInWithPassword({ email, password: authPass });
    if (res.error) { setAuthMsg(authMode === "signup" && /registered|exists/i.test(res.error.message) ? "That name is taken" : authMode === "signin" ? "Wrong name or password" : res.error.message); return; }
    setAuthPass(""); setAuthMsg(""); await loadProfile();
  };
  const signOut = async () => { await supabase.auth.signOut(); applyProfile(null); setIsAdmin(false); setTab((t) => (t === "admin" ? "account" : t)); };
  const setWallet = (w: Wallet) => { setWalletState(w); };
  const [netMsg, setNetMsg] = useState("");
  const net = useRef<NetSession | null>(null);
  const practiceMap = useRef<MapId>("exoplanet");
  const completedPractice = useRef<Game | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const tools = {
      get state() { return game.current; },
      finishRound: () => { game.current.over = { winners: [game.current.fighters[0]?.name ?? "You"], reason: "Kill limit reached" }; force((n) => n + 1); },
      map: (map: MapId) => { if (map in MAP_NAMES) { resetRound(game.current, map); practiceMap.current = map; force((n) => n + 1); } },
      weapon: (id: number) => { const player = game.current.fighters[0]; if (player && WEAPONS[id]) { player.weapon = id; force((n) => n + 1); } },
      sim: (seconds: number) => { for (let i = 0; i < Math.min(seconds, 600) * 60; i++) step(game.current, { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null }, 1 / 60); force((n) => n + 1); },
    };
    Object.assign(window, { __game: tools });
    return () => { Reflect.deleteProperty(window, "__game"); };
  }, []);

  useEffect(() => {
    guestCallsign.current = guestName(); setName(guestCallsign.current);
    void loadProfile();
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") applyProfile(null); });
    return () => { net.current?.close(); sub.subscription.unsubscribe(); };
  }, []);

  const setRoomInUrl = (code: string | null) => {
    const u = new URL(window.location.href);
    if (code) u.searchParams.set("room", code); else u.searchParams.delete("room");
    window.history.replaceState(null, "", u);
  };
  const leaveOnline = () => {
    net.current?.close(); net.current = null; setRoomInUrl(null);
    game.current = createGame(); setScreen("menu");
    void loadProfile(); // pick up XP/stats credited during the match
  };
  const startOnline = (code: string) => {
    net.current?.close();
    const clean = code;
    const g = createGame("online", profile ? name.trim().slice(0, 16) || profile.username : guestCallsign.current, profile ? loadout : GUEST_LOADOUT, profile ? settings.gadget : GUEST_GADGET);
    g.fighters[0]!.skin = profile ? wallet.equipped : "default";
    if (profile) equipAttachments(g.fighters[0]!, profile.attachments);
    g.fighters[0]!.titanId = profile ? settings.titan : "ion";
    game.current = g;
    net.current = new NetSession(clean, true, g.fighters[0]!.name, () => game.current, () => {
      setNetMsg(`${lobbyLabel(clean)} is full (${MAX_PLAYERS} players)`); leaveOnline();
    }, profile?.id ?? null);
    setNetMsg(""); lock();
  };
  useEffect(() => {
    if (screen !== "menu" || tab !== "play") return;
    const load = () => listLobbies().then(setLobbies).catch(() => setNetMsg("Couldn't load the server list."));
    void load(); const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [screen, tab]);

  useEffect(() => {
    const saved = localStorage.getItem("gamma-settings");
    if (saved) try { const v = JSON.parse(saved); setSettings((st) => ({ ...DEFAULTS, ...v, gadget: st.gadget, binds: { ...DEFAULT_BINDS, ...v.binds } })); } catch { /* ignore */ }
    setSettingsLoaded(true);
  }, []);
  useEffect(() => { if (!settingsLoaded) return; localStorage.setItem("gamma-settings", JSON.stringify(settings)); binds = settings.binds; }, [settings, settingsLoaded]);
  useEffect(() => { const player = game.current.fighters[0]; if (player) equipGadget(player, settings.gadget); }, [settings.gadget]);
  const rebinding = useRef<Action | null>(null);
  const [listening, setListening] = useState<Action | null>(null);
  useEffect(() => {
    if (!listening) return;
    rebinding.current = listening;
    const assign = (code: string) => {
      if (code !== "Escape") setSettings((s) => ({ ...s, binds: swapBinding(s.binds, listening, code) }));
      keys.clear(); setListening(null);
    };
    const kd = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); assign(e.code); };
    const md = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); assign(`Mouse${e.button}`); };
    const cm = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("keydown", kd, true);
    window.addEventListener("mousedown", md, true);
    window.addEventListener("contextmenu", cm, true);
    return () => {
      window.removeEventListener("keydown", kd, true); window.removeEventListener("mousedown", md, true);
      window.removeEventListener("contextmenu", cm, true); rebinding.current = null;
    };
  }, [listening]);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement) return; if (rebinding.current) return; keys.add(e.code); if (e.code === binds.scoreboard) { e.preventDefault(); setShowBoard(true); } if (document.pointerLockElement && Object.values(binds).includes(e.code)) e.preventDefault(); };
    const ku = (e: KeyboardEvent) => { keys.delete(e.code); if (e.code === binds.scoreboard) setShowBoard(false); };
    const mm = (e: MouseEvent) => { if (document.pointerLockElement) { mouse.dx += e.movementX; mouse.dy += e.movementY; } };
    const md = (e: MouseEvent) => { if (!document.pointerLockElement || rebinding.current) return; e.preventDefault(); keys.add(`Mouse${e.button}`); if (`Mouse${e.button}` === binds.scoreboard) setShowBoard(true); };
    const mu = (e: MouseEvent) => { keys.delete(`Mouse${e.button}`); if (`Mouse${e.button}` === binds.scoreboard) setShowBoard(false); };
    const cm = (e: MouseEvent) => { if (document.pointerLockElement) e.preventDefault(); };
    const pl = () => { if (!document.pointerLockElement) { keys.clear(); setShowBoard(false); setScreen((s) => (s === "playing" ? "paused" : s)); } };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    window.addEventListener("mousemove", mm); window.addEventListener("mousedown", md); window.addEventListener("mouseup", mu);
    document.addEventListener("pointerlockchange", pl);
    window.addEventListener("contextmenu", cm);
    const iv = setInterval(() => force((n) => n + 1), 100);
    return () => {
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
      window.removeEventListener("mousemove", mm); window.removeEventListener("mousedown", md); window.removeEventListener("mouseup", mu);
      document.removeEventListener("pointerlockchange", pl); clearInterval(iv);
      window.removeEventListener("contextmenu", cm);
    };
  }, []);

  const lock = () => { wrap.current?.querySelector("canvas")?.requestPointerLock?.(); setScreen("playing"); };
  const startMatch = () => { net.current?.close(); net.current = null; setRoomInUrl(null); game.current = createGame("bots", "You", profile ? loadout : GUEST_LOADOUT, profile ? settings.gadget : GUEST_GADGET, practiceMap.current); game.current.fighters[0]!.skin = profile ? wallet.equipped : "default"; if (profile) equipAttachments(game.current.fighters[0]!, profile.attachments); game.current.fighters[0]!.titanId = profile ? settings.titan : "ion"; lock(); };
  const selectWeapon = (slot: keyof Loadout, id: number) => {
    if (!profile) return;
    const next = normalizeLoadout({ ...loadout, [slot]: id }, profile.level);
    setLoadout(next); void savePlayer({ loadout: next });
  };

  const g = game.current, p = g.fighters[0]!, w = WEAPONS[p.weapon]!;
  useEffect(() => {
    if (g.over && document.pointerLockElement) document.exitPointerLock();
    if (g.mode === "bots" && g.over && completedPractice.current !== g) {
      completedPractice.current = g; practiceMap.current = nextMap(g.mapId);
    }
    if (g.over) {
      const token = g.mode === "online" ? `net-${net.current?.match.id}` : `bots-${g.time}-${g.mapId}`;
      if (rewarded.current !== token) {
        rewarded.current = token;
        const me = g.fighters[0]!;
        const won = g.over.winners.length === 1 && g.over.winners[0] === me.name;
        // Only online matches pay out; coins and stats are credited by the backend from verified deaths.
        if (!profile || g.mode !== "online") setLastReward(0);
        else {
          setLastReward(matchReward(me.kills, false));
          const session = net.current;
          void (async () => {
            if (won && session && await session.claimWin()) setLastReward(matchReward(me.kills, true));
            await loadProfile();
          })();
        }
      }
    }
  }, [g, g.over]);
  // Predict level-ups during online matches: backend credits 50 XP per verified kill.
  const levelBase = useRef({ key: "", xp: 0, level: 1 });
  const [levelBanner, setLevelBanner] = useState<{ level: number; until: number } | null>(null);
  if (profile && g.mode === "online" && !g.over) {
    const key = `${net.current?.matchKey ?? ""}`;
    if (levelBase.current.key !== key) levelBase.current = { key, xp: profile.xp, level: profile.level };
    const predicted = levelFromXp(levelBase.current.xp + p.kills * XP_PER_KILL);
    if (predicted > levelBase.current.level) { levelBase.current.level = predicted; setTimeout(() => setLevelBanner({ level: predicted, until: Date.now() + 10_000 }), 0); }
  }
  useEffect(() => { if (!levelBanner) return; const t = setTimeout(() => setLevelBanner(null), Math.max(0, levelBanner.until - Date.now())); return () => clearTimeout(t); }, [levelBanner]);
  const sorted = [...g.fighters].sort((a, b) => b.kills - a.kills);
  const paused = screen !== "playing" || !!g.over;
  if (paused) { /* freeze the sim while in menus */ }
  const hitRecent = g.time - g.hitMarkerAt < 0.12;
  const dmgRecent = g.time - g.damageAt < 0.3;
  const speed = Math.hypot(p.vel.x, p.vel.z);
  const ns = net.current;
  const aimHeld = actionHeld(settings.binds, keys, "aim");
  const aiming = screen === "playing" && !g.over && isAiming(p, aimHeld);
  const scoped = aiming && isScoped(p, aimHeld);
  const sight = weaponSight(p.weapon);
  const timerText = !ns ? fmt(TUNING.MATCH_TIME - g.time)
    : ns.status !== "connected" ? "Connecting…"
    : ns.match.status === "waiting" ? `Warm-up · ${ns.roster.length}/${MAX_PLAYERS}`
    : fmt((ns.match.endsAt - Date.now()) / 1000);

  return (
    <div ref={wrap} className="relative h-screen w-screen overflow-hidden bg-background font-sans text-foreground select-none">
      <Canvas key={settings.antialias ? "aa" : "noaa"} shadows={settings.shadows} camera={{ fov: settings.fov, near: 0.05, far: 300 }} frameloop={screen === "playing" && !g.over ? "always" : "demand"}
        gl={{ antialias: settings.antialias, powerPreference: "high-performance" }} dpr={[Math.min(0.5, settings.renderScale), settings.renderScale]}>
        <Scene game={game} settings={settings} onReady={() => force((n) => n + 1)} />
      </Canvas>

      {screen === "playing" && !g.over && (
        <>
          {/* crosshair */}
          {scoped && <div className="scope-overlay" aria-label="Scoped aim"><div className="scope-lens"><div className="scope-reticle-horizontal" /><div className="scope-reticle-vertical" /><div className="scope-center" /></div></div>}
          {aiming && !scoped && sight !== "focus" && <div className={`aim-sight aim-sight-${sight}`} aria-label={sight === "red-dot" ? "Red dot sight" : "Iron sights"}>{sight === "red-dot" ? <span className="aim-dot" /> : <><span className="iron-rear" /><span className="iron-front" /></>}</div>}
          <div className="pointer-events-none absolute left-1/2 top-1/2">
            {(!aiming || sight === "focus") && [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y], i) => (
              <div key={i} className="absolute" style={{
                background: settings.crossColor, boxShadow: "0 0 0 1px rgba(0,0,0,.6)",
                width: x ? settings.crossSize : 2, height: y ? settings.crossSize : 2,
                left: x ? (x > 0 ? settings.crossGap : -settings.crossGap - settings.crossSize) : -1,
                top: y ? (y > 0 ? settings.crossGap : -settings.crossGap - settings.crossSize) : -1,
              }} />
            ))}
            {hitRecent && <div className="absolute -left-3 -top-3 h-6 w-6 rotate-45 border-2 border-x-transparent border-primary-foreground" />}
          </div>
          {dmgRecent && <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(220,40,20,0.55)]" />}
          {!p.alive && <div className="absolute inset-0 grid place-items-center bg-destructive/30 text-4xl font-display uppercase tracking-widest">Eliminated — respawning</div>}

          <div className="absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-3 whitespace-nowrap font-display">
            <div className="bg-card/80 px-3 py-1 text-lg">{p.kills} <span className="text-muted-foreground text-xs">/ {TUNING.KILLS_TO_WIN}</span></div>
            <div className="bg-primary px-4 py-1 text-2xl text-primary-foreground">{timerText}</div>
            <div className="bg-card/80 px-3 py-1 text-sm">Lead: {sorted[0]!.name} {sorted[0]!.kills}</div>
          </div>
          {levelBanner && <div role="status" aria-label="Level up" className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 border border-primary bg-primary px-6 py-2 text-center font-display uppercase text-primary-foreground shadow-lg">
            <div className="text-xs tracking-widest">Level up</div><div className="text-3xl">Level {levelBanner.level}</div>
            {SKINS.filter((sk) => sk.level === levelBanner.level).map((sk) => <div key={sk.id} className="text-xs">Unlocked skin: {sk.name}</div>)}
            {levelBanner.level === MAX_LEVEL && <div className="text-xs">Secret weapon unlocked: {WEAPONS[10]!.name}</div>}
          </div>}
          <div aria-label="Current map" className="absolute left-1/2 top-16 -translate-x-1/2 bg-card/80 px-3 py-1 text-xs font-display uppercase">{MAP_NAMES[g.mapId]}</div>
          {ns && <div className="absolute left-4 top-4 bg-card/80 px-3 py-1 font-display text-sm uppercase tracking-wider">{lobbyLabel(ns.code)} · {ns.roster.length}/{MAX_PLAYERS}{ns.match.status === "waiting" && ns.status === "connected" ? <div className="text-xs normal-case text-muted-foreground">Need 2 players to start</div> : null}</div>}
          <div className="absolute right-4 top-4 space-y-1 text-right text-sm">
            {g.feed.slice(-5).map((f, i) => <div key={i} className="bg-card/70 px-2 py-0.5">{f.text}</div>)}
          </div>
          <div className="absolute bottom-28 left-6 sm:bottom-6 font-display">
            <div className="text-xs uppercase tracking-widest text-muted-foreground">Integrity</div>
            <div className="mt-1 h-3 w-40 sm:w-64 bg-card/70"><div className="h-full bg-primary transition-all" style={{ width: `${Math.max(0, p.hp)}%` }} /></div>
            <div className="mt-2 text-xs text-muted-foreground">
              {p.sliding ? "SLIDING" : p.wallNormal ? "WALL-RUN" : p.grounded ? p.sprinting ? "SPRINTING" : "GROUND" : p.jumpsLeft ? "AIR · double jump ready" : "AIR"} · {speed.toFixed(1)} m/s
            </div>
            {p.gadget !== "none" && <div aria-label="Gadget status" className="mt-2 text-sm text-primary">
              {keyLabel(settings.binds.grapple)} · {p.gadget !== "grapple" ? `${GADGET_NAMES[p.gadget]} · ${g.time < p.stimUntil ? `BOOST ${Math.ceil(p.stimUntil - g.time)}s · ` : g.time < p.cloakUntil ? `CLOAKED ${Math.ceil(p.cloakUntil - g.time)}s · ` : g.time < p.scanUntil ? `SCANNING ${Math.ceil(p.scanUntil - g.time)}s · ` : ""}${g.time < p.stimReadyAt ? `${Math.ceil(p.stimReadyAt - g.time)}s` : "READY"}` : `Grapple · ${p.grapple ? "ACTIVE" : g.time < p.grappleReadyAt ? `${Math.ceil(p.grappleReadyAt - g.time)}s` : "READY"}`}
            </div>}
          </div>
          <div aria-label="Titan status" className="absolute bottom-40 left-1/2 -translate-x-1/2 text-center font-display sm:bottom-24">
            {p.inTitan && p.titan ? <>
              <div className="text-xs uppercase tracking-widest text-muted-foreground">{titanById(p.titanId).name} · hull</div>
              <div className="mt-1 h-3 w-64 bg-card/70"><div className="h-full bg-primary" style={{ width: `${Math.max(0, p.titan.hp / titanById(p.titanId).hp * 100)}%` }} /></div>
              <div className="mt-1 text-xs text-muted-foreground">{keyLabel(settings.binds.titan)} to disembark</div>
            </> : p.titan ? <div className="bg-card/80 px-3 py-1 text-sm uppercase">
              {g.time < p.titan.landAt ? `Titanfall in ${Math.ceil(p.titan.landAt - g.time)}s` : canEmbark(g, p) ? `${keyLabel(settings.binds.titan)} · Board ${titanById(p.titanId).name}` : `${titanById(p.titanId).name} ready · ${Math.round(Math.hypot(p.pos.x - p.titan.pos.x, p.pos.z - p.titan.pos.z))} m`}
            </div> : <div className="w-48">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">{p.titanMeter >= 100 ? `${keyLabel(settings.binds.titan)} · Call ${titanById(p.titanId).name}` : `Titan ${Math.floor(p.titanMeter)}%`}</div>
              <div className="mt-1 h-1.5 bg-card/70"><div className="h-full bg-primary" style={{ width: `${p.titanMeter}%` }} /></div>
            </div>}
          </div>
          {p.inTitan ? <div className="absolute bottom-6 right-6 text-right font-display">
            <div className="text-5xl">{p.titanReloadUntil ? "··" : p.titanAmmo}<span className="text-xl text-muted-foreground"> / {titanWeapon(p).mag}</span></div>
            <div className="text-sm uppercase tracking-widest">{titanWeapon(p).name} <span className="text-muted-foreground">{titanWeapon(p).cls}</span></div>
          </div> : <div className="absolute bottom-6 right-6 text-right font-display">
            <div className="text-5xl">{w.melee ? (g.time < p.nextShot ? "··" : "READY") : <>{p.reloadUntil ? "··" : p.ammo[p.weapon] ?? 0}<span className="text-xl text-muted-foreground"> / {weaponStats(p, p.weapon)?.mag ?? w.mag}</span></>}</div>
            <div className="text-sm uppercase tracking-widest">{w.name} <span className="text-muted-foreground">{w.cls}</span></div>
            <div className="mt-2 flex flex-wrap justify-end gap-3" aria-label="Equipped weapons">
              {LOADOUT_SLOTS.map((slot, i) => <span key={slot} className={`border-b-2 py-1 text-xs ${p.weapon === p.loadout[slot] ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}>{i + 1} · {WEAPONS[p.loadout[slot]]?.name}</span>)}
            </div>
          </div>}
          {showBoard && <Board g={g} />}
        </>
      )}

      {g.over && (
        <Overlay>
          <h2 className="font-display text-5xl uppercase">{g.over.winners.length > 1 ? "Draw" : g.over.winners[0] === "You" ? "Victory" : `${g.over.winners[0] ?? ""} wins`}</h2>
          <p className="text-muted-foreground">{g.over.reason}</p>
          {!profile ? <p className="text-sm text-muted-foreground">Sign in to earn GammaCoins.</p>
            : g.mode !== "online" ? <p className="text-sm text-muted-foreground">Bot matches don't earn GammaCoins or count toward stats.</p>
            : <p className="font-display text-2xl uppercase text-primary">≈ +{lastReward} GammaCoins</p>}
          <Board g={g} inline />
          {ns ? (
            <>
              {MAP_ROTATION.length > 1 && <MapVote current={g.mapId} counts={Object.values(ns.votes)} mine={ns.myVote} leading={ns.votedMap()} onVote={(m) => { ns.vote(m); force((n) => n + 1); }} />}
              <p className="text-sm text-muted-foreground">Next match in {Math.max(0, Math.ceil((ns.match.nextAt - Date.now()) / 1000))}s</p>
              <button className="btn-ghost" onClick={leaveOnline}>Leave room</button>
            </>
          ) : (
            <>
              {MAP_ROTATION.length > 1 && <MapVote current={g.mapId} counts={[]} mine={practiceMap.current} leading={practiceMap.current} onVote={(m) => { practiceMap.current = m; force((n) => n + 1); }} />}
              <Button onClick={startMatch}>Next round · {MAP_NAMES[practiceMap.current]}</Button>
              <Button variant="ghost" onClick={() => { setScreen("menu"); game.current = createGame(); }}>Back to menu</Button>
            </>
          )}
        </Overlay>
      )}

      {screen === "paused" && !g.over && (
        <Overlay>
          <h2 className="font-display text-4xl uppercase">Paused</h2>
          <button className="btn-primary" onClick={lock}>Resume</button>
          <button className="btn-ghost" onClick={() => (ns ? leaveOnline() : setScreen("menu"))}>{ns ? "Leave room" : "Quit to menu"}</button>
        </Overlay>
      )}

      {screen === "menu" && (
        <div className="absolute inset-0 flex flex-col md:flex-row bg-background/85 backdrop-blur-sm">
          <div className="flex shrink-0 flex-row flex-wrap items-center gap-1 border-b border-border bg-card/60 p-4 md:w-80 md:flex-col md:items-stretch md:border-b-0 md:border-r md:p-8">
            <h1 className="hidden md:block font-display text-5xl uppercase leading-none tracking-tight">Project<br /><span className="text-primary">Gamma</span></h1>
            <p className="hidden md:block mb-8 mt-2 text-xs uppercase tracking-[0.3em] text-muted-foreground">Alpha 0.4 · online FFA</p>
            {(["play", "loadout", "skins", "settings", "account", ...(isAdmin ? ["admin" as const] : [])] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-3 py-2 text-left font-display text-base md:text-xl uppercase tracking-wide transition-colors ${tab === t ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>{t}</button>
            ))}
          </div>
          <div className="flex-1 overflow-auto p-4 md:p-10">
            {tab === "play" && (
              <div className="max-w-xl space-y-5">
                <h2 className="font-display text-3xl uppercase">Free-for-all · Stackyard</h2>
                <p className="text-muted-foreground">First to {TUNING.KILLS_TO_WIN} kills or most kills after 5 minutes. Join one of the four lobbies or practice against bots.</p>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  <li><b>WASD</b> move</li><li><b>Mouse</b> aim / fire</li>
                  <li><b>Space</b> jump · double jump</li><li><b>Run into a wall mid-air</b> wall-run</li>
                  <li><b>Space on wall</b> kick off, keep speed</li><li><b>1 / 2 / 3</b> primary / secondary / melee</li>
                  <li><b>Ctrl</b> slide · <b>R</b> reload</li><li><b>{keyLabel(settings.binds.grapple)}</b> gadget</li><li><b>3 · Mouse</b> knife strike</li>
                  <li><b>Tab</b> scoreboard</li><li><b>Esc</b> pause</li>
                </ul>
                <label className="block text-sm">Callsign
                  <input className="mt-1 block w-64 border border-input bg-card px-3 py-2 disabled:opacity-60" maxLength={16} value={name} disabled={!profile}
                    onChange={(e) => setName(e.target.value)} onBlur={() => void savePlayer({ name })} />
                  {!profile && <span className="mt-1 block text-xs text-muted-foreground">Sign in to change your callsign.</span>}</label>
                <div className="space-y-3 border border-border p-4">
                  <div className="font-display text-lg uppercase">Online · up to {MAX_PLAYERS} players</div>
                  <table className="w-full text-left text-sm" aria-label="Server browser">
                    <thead className="text-xs uppercase text-muted-foreground"><tr><th className="py-1">Lobby</th><th>Players</th><th>Map</th><th>Status</th><th /></tr></thead>
                    <tbody>
                      {(lobbies ?? []).map((l) => {
                        const full = l.players >= MAX_PLAYERS;
                        const st = l.status === "live" ? `Live · ${Math.floor(l.remaining / 60)}:${String(l.remaining % 60).padStart(2, "0")} left` : l.status === "ended" ? "Post-game" : l.status === "waiting" ? "Waiting for players" : "Empty";
                        return (
                          <tr key={l.code} className="border-t border-border">
                            <td className="py-2 font-display text-lg uppercase">{lobbyLabel(l.code)}</td>
                            <td>{l.players}/{MAX_PLAYERS}</td>
                            <td>{l.players > 0 ? MAP_NAMES[l.mapId] : "—"}</td>
                            <td className="text-muted-foreground">{st}</td>
                            <td className="text-right"><button className="btn-primary" disabled={full} onClick={() => startOnline(l.code)}>{full ? "Full" : "Join"}</button></td>
                          </tr>);
                      })}
                      {!lobbies && <tr><td colSpan={5} className="py-2 text-muted-foreground">Loading lobbies…</td></tr>}
                    </tbody>
                  </table>
                  {netMsg && <p className="text-sm text-primary">{netMsg}</p>}
                </div>
                <button className="btn-ghost" onClick={startMatch}>Practice offline vs bots</button>
              </div>
            )}
            {tab === "loadout" && (() => {
              const level = profile?.level ?? 1;
              const gadgetName = (gd: Gadget) => GADGET_NAMES[gd];
              const gadgetDesc = (gd: Gadget) => ({
                grapple: "32 m range · 1.2s cooldown",
                stim: `Full health · +${Math.round((TUNING.STIM_SPEED_MULTIPLIER - 1) * 100)}% speed · ${TUNING.STIM_COOLDOWN}s cooldown`,
                cloak: `Near-invisible for ${TUNING.CLOAK_DURATION}s, even while shooting · ${TUNING.CLOAK_COOLDOWN}s cooldown`,
                scanner: `See enemies through walls within ${TUNING.SCAN_RANGE} m for ${TUNING.SCAN_DURATION}s · ${TUNING.SCAN_COOLDOWN}s cooldown`,
                impulse: `Thrown blast that knocks players back · ${TUNING.NADE_DAMAGE} dmg max · ${TUNING.NADE_COOLDOWN}s cooldown`,
                none: "Empty slot",
              })[gd];
              const titanDesc = (id: TitanId) => { const t = titanById(id); return `${t.cls} · ${t.hp} hull · ${t.speed} m/s · ${t.weapon.name} (${t.weapon.damage}${t.weapon.pellets > 1 ? `×${t.weapon.pellets}` : ""} dmg, ${t.weapon.mag} mag)`; };
              const statLine = (id: number) => { const wp = profile ? applyAttachments(WEAPONS[id]!, profile.attachments[id]) : WEAPONS[id]!; return wp.melee ? "One-hit kill · 2.4 m" : `${wp.damage}${wp.pellets > 1 ? `×${wp.pellets}` : ""} dmg · ${wp.mag} mag · ${wp.rocket ? `${wp.rocket.radius} m blast` : `${wp.rpm} rpm`}`; };
              const rows: { key: string; label: string; title: string; sub: string; weapon?: number }[] = [
                ...LOADOUT_SLOTS.map((slot) => ({ key: slot, label: slot, title: WEAPONS[loadout[slot]]!.name, sub: statLine(loadout[slot]), weapon: loadout[slot] })),
                { key: "gadget", label: "gadget", title: gadgetName(settings.gadget), sub: gadgetDesc(settings.gadget) },
                { key: "titan", label: "titan", title: titanById(settings.titan).name, sub: titanDesc(settings.titan) },
              ];
              return <div className="max-w-2xl space-y-3">
                <h2 className="font-display text-3xl uppercase">Loadout</h2>
                {!profile && <p className="border border-primary/50 bg-primary/10 px-3 py-2 text-sm">Guests use the default kit. <button className="underline" onClick={() => setTab("account")}>Sign in</button> to customise your loadout.</p>}
                <div className="divide-y divide-border border border-border">
                  {rows.map((row, i) => {
                    const expanded = open === row.key && !!profile;
                    const att = row.weapon !== undefined ? profile?.attachments[row.weapon] ?? {} : {};
                    const slots = row.weapon !== undefined ? attachmentSlotsFor(WEAPONS[row.weapon]) : [];
                    return <section key={row.key} aria-label={row.label}>
                      <button type="button" aria-expanded={expanded} disabled={!profile} onClick={() => setOpen(expanded ? null : row.key)}
                        className={`flex w-full items-center gap-4 px-4 py-3 text-left ${expanded ? "bg-primary/10" : "hover:bg-secondary"} disabled:cursor-default disabled:hover:bg-transparent`}>
                        <span className="w-6 font-display text-sm text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                        <span className="hidden w-24 shrink-0 font-display text-xs uppercase tracking-widest text-muted-foreground sm:block">{row.label}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-xl uppercase leading-tight">{row.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{row.sub}</span>
                          {slots.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{slots.map((sl) => <span key={sl} className={`border px-1.5 text-[10px] uppercase ${att[sl] ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>{attachmentById(att[sl])?.name ?? `No ${SLOT_LABEL[sl].toLowerCase()}`}</span>)}</span>}
                        </span>
                        {profile && <span className="text-xs text-primary">{expanded ? "Close ▴" : "Edit ▾"}</span>}
                      </button>
                      {expanded && <div className="space-y-3 border-t border-border bg-card/40 px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {row.key === "titan"
                            ? TITANS.map((t) => <button key={t.id} type="button" aria-label={`Equip ${t.name} titan`} aria-pressed={settings.titan === t.id}
                                onClick={() => setSettings({ ...settings, titan: t.id })}
                                className={`border px-3 py-1.5 text-left ${settings.titan === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>
                                <span className="block font-display text-sm uppercase">{t.name}</span><span className="block text-[10px] opacity-80">{t.cls}</span></button>)
                            : row.key === "gadget"
                            ? GADGETS.map((gd) => <button key={gd} type="button" aria-label={`Equip ${gd === "none" ? "no gadget" : gadgetName(gd)}`} aria-pressed={settings.gadget === gd}
                                onClick={() => { setSettings({ ...settings, gadget: gd }); void savePlayer({ gadget: gd }); }}
                                className={`border px-3 py-1.5 font-display text-sm uppercase ${settings.gadget === gd ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>{gadgetName(gd)}</button>)
                            : SLOT_WEAPONS[row.key as keyof Loadout].filter((id) => weaponUnlocked(id, level)).map((id) => <button key={id} type="button" aria-pressed={row.weapon === id}
                                onClick={() => selectWeapon(row.key as keyof Loadout, id)}
                                className={`border px-3 py-1.5 text-left ${row.weapon === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>
                                <span className="block font-display text-sm uppercase">{WEAPONS[id]!.name}</span><span className="block text-[10px] opacity-80">{WEAPONS[id]!.cls}</span></button>)}
                        </div>
                        {slots.length > 0 && <div className="space-y-2 border-t border-border pt-3" aria-label="Attachments">
                          <div className="font-display text-xs uppercase tracking-widest text-muted-foreground">Attachments · {WEAPONS[row.weapon!]!.name}</div>
                          {slots.map((sl) => <div key={sl} className="flex flex-wrap items-center gap-2">
                            <span className="w-20 text-xs uppercase text-muted-foreground">{SLOT_LABEL[sl]}</span>
                            <button type="button" aria-pressed={!att[sl]} onClick={() => void setAttachment(row.weapon!, sl, null)} className={`border px-2 py-1 text-xs ${!att[sl] ? "border-primary text-primary" : "border-border hover:bg-secondary"}`}>None</button>
                            {ATTACHMENTS.filter((a) => a.slot === sl && attachmentFits(WEAPONS[row.weapon!], a)).map((a) => { const locked = a.level > level; return <button key={a.id} type="button" disabled={locked} aria-pressed={att[sl] === a.id} title={attachmentDesc(WEAPONS[row.weapon!], a)}
                              onClick={() => void setAttachment(row.weapon!, sl, a.id)}
                              className={`border px-2 py-1 text-left text-xs ${att[sl] === a.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"} disabled:opacity-40`}>
                              {a.name} <span className="opacity-75">· {locked ? `Lv ${a.level}` : attachmentDesc(WEAPONS[row.weapon!], a)}</span></button>; })}
                          </div>)}
                        </div>}
                      </div>}
                    </section>;
                  })}
                </div>
              </div>;
            })()}
            {tab === "skins" && (
              <div className="max-w-2xl space-y-3">
                <h2 className="font-display text-3xl uppercase">Skins</h2>
                <p className="text-xs text-muted-foreground">Skins are level rewards. Earn {XP_PER_KILL} XP per online kill.</p>
                {!profile && <p className="border border-primary/50 bg-primary/10 px-3 py-2 text-sm">Guests don't level up or unlock skins. <button className="underline" onClick={() => setTab("account")}>Create an account</button> to start leveling.</p>}
                <div className="grid gap-2 sm:grid-cols-2">
                  {SKINS.map((sk) => {
                    const owned = wallet.owned.includes(sk.id), equipped = wallet.equipped === sk.id;
                    return <Button key={sk.id} variant="ghost" disabled={!profile || !owned} aria-label={`${owned ? "Equip" : "Locked"} ${sk.name}`}
                      onClick={async () => {
                        if (owned) { setWallet(equipSkin(wallet, sk.id)); void savePlayer({ equipped: sk.id }); }
                      }}
                      className={`h-auto min-h-20 justify-start gap-3 rounded-none border px-4 py-3 text-left whitespace-normal ${equipped ? "border-primary bg-primary/10" : "border-border"}`}>
                      <span className="h-12 w-8 shrink-0 rounded-full border border-border" style={{ background: sk.body, boxShadow: `inset 0 -6px 0 ${sk.visor}` }} />
                      <span className="flex flex-col"><span className="font-display text-lg uppercase">{sk.name}</span>
                        <span className="text-xs text-muted-foreground">{equipped ? "Equipped" : owned ? "Owned · click to equip" : `Unlocks at level ${sk.level}`}</span></span>
                    </Button>;
                  })}
                </div>
              </div>
            )}
            {tab === "account" && (
              <div className="max-w-md space-y-4">
                <h2 className="font-display text-3xl uppercase">Account</h2>
                {profile ? (
                  <div className="space-y-3 border border-border p-4">
                    <p>Signed in as <b className="text-primary">{profile.username}</b></p>
                    <p className="text-sm text-muted-foreground">{wallet.coins} GC · {wallet.owned.length} skins unlocked</p>
                    {(() => { const lp = levelProgress(profile.xp); return <div aria-label="Account level" className="space-y-1">
                      <div className="flex justify-between font-display uppercase"><span className="text-2xl">Level {lp.level}</span><span className="text-sm text-muted-foreground">{lp.need ? `${lp.into} / ${lp.need} XP` : "Max level"}</span></div>
                      <div className="h-2 bg-card"><div className="h-full bg-primary" style={{ width: `${lp.need ? (lp.into / lp.need) * 100 : 100}%` }} /></div>
                    </div>; })()}
                    <dl aria-label="Career stats" className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                      {[["Kills", profile.stats.kills], ["Deaths", profile.stats.deaths], ["K/D", kdRatio(profile.stats)], ["Assists", profile.stats.assists], ["Damage", profile.stats.damage]].map(([k, v]) => (
                        <div key={k} className="bg-card/60 px-2 py-2"><dt className="text-xs uppercase text-muted-foreground">{k}</dt><dd className="font-display text-2xl">{v}</dd></div>))}
                    </dl>
                    <p className="text-xs text-muted-foreground">Online matches only. Bot matches don't count.</p>
                    <button className="btn-ghost" onClick={signOut}>Sign out</button>
                  </div>
                ) : (
                  <form className="space-y-3 border border-border p-4" onSubmit={(e) => { e.preventDefault(); void submitAuth(); }}>
                    <p className="text-sm text-muted-foreground">No email needed. Accounts earn GammaCoins, level up to unlock skins, pick a callsign and customise loadouts. Guests play as {guestCallsign.current} with the default kit.</p>
                    <div className="flex gap-2">{(["signin", "signup"] as const).map((m) => <button type="button" key={m} onClick={() => { setAuthMode(m); setAuthMsg(""); }}
                      className={`px-3 py-1 font-display uppercase ${authMode === m ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}>{m === "signin" ? "Sign in" : "Create account"}</button>)}</div>
                    <label className="block text-sm">Name<input className="mt-1 block w-full border border-input bg-card px-3 py-2" maxLength={16} autoComplete="username" value={authUser} onChange={(e) => setAuthUser(e.target.value)} /></label>
                    <label className="block text-sm">Password<input type="password" className="mt-1 block w-full border border-input bg-card px-3 py-2" autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={authPass} onChange={(e) => setAuthPass(e.target.value)} /></label>
                    <button type="submit" className="btn-primary">{authMode === "signin" ? "Sign in" : "Create account"}</button>
                    {authMsg && <p className="text-sm text-primary">{authMsg}</p>}
                  </form>
                )}
              </div>
            )}
            {tab === "admin" && isAdmin && <AdminPanel />}
            {tab === "settings" && (
              <div className="max-w-lg space-y-6">
                <h2 className="font-display text-3xl uppercase">Settings</h2>
                <Slider label="Field of view" min={70} max={120} step={1} value={settings.fov} onChange={(v) => setSettings({ ...settings, fov: v })} />
                <Slider label="Mouse sensitivity" min={0.2} max={3} step={0.05} value={settings.sens} onChange={(v) => setSettings({ ...settings, sens: v })} />
                <Slider label="Crosshair size" min={2} max={20} step={1} value={settings.crossSize} onChange={(v) => setSettings({ ...settings, crossSize: v })} />
                <Slider label="Crosshair gap" min={0} max={16} step={1} value={settings.crossGap} onChange={(v) => setSettings({ ...settings, crossGap: v })} />
                <label className="flex items-center justify-between text-sm">Crosshair color
                  <input type="color" value={settings.crossColor} onChange={(e) => setSettings({ ...settings, crossColor: e.target.value })} /></label>
                <h3 className="font-display text-xl uppercase pt-2">Keybinds</h3>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                  {ACTIONS.map(([a, label]) => (
                    <label key={a} className="flex items-center justify-between text-sm">{label}
                      <Button variant="ghost" type="button" aria-label={`Rebind ${label}`} onClick={() => setListening(a)}
                        className={`w-24 border px-2 py-1 font-display uppercase ${listening === a ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                        {listening === a ? "Press input" : keyLabel(settings.binds[a])}</Button>
                    </label>
                  ))}
                </div>
                <button className="btn-ghost" onClick={() => setSettings({ ...settings, binds: DEFAULT_BINDS })}>Reset keybinds</button>
                <h3 className="font-display text-xl uppercase pt-2">Graphics</h3>
                <Toggle label="Shadows" value={settings.shadows} onChange={(v) => setSettings({ ...settings, shadows: v })} />
                <Toggle label="Textures" value={settings.textures} onChange={(v) => setSettings({ ...settings, textures: v })} />
                <Toggle label="Anti-aliasing" value={settings.antialias} onChange={(v) => setSettings({ ...settings, antialias: v })} />
                <Toggle label="Reflections / ambient lighting" value={settings.envLight} onChange={(v) => setSettings({ ...settings, envLight: v })} />
                <Toggle label="Fog" value={settings.fog} onChange={(v) => setSettings({ ...settings, fog: v })} />
                <Slider label="Render resolution" min={0.5} max={2} step={0.25} value={settings.renderScale} onChange={(v) => setSettings({ ...settings, renderScale: v })} />
                <div className="flex gap-3">
                  <button className="btn-ghost" onClick={() => setSettings({ ...settings, ...PERFORMANCE })}>Max performance</button>
                  <button className="btn-ghost" onClick={() => setSettings(DEFAULTS)}>Reset to defaults</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Slider({ label, value, onChange, ...r }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm">
      <div className="mb-1 flex justify-between"><span>{label}</span><span className="text-muted-foreground">{value}</span></div>
      <input type="range" className="w-full accent-primary" value={value} {...r} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/80 backdrop-blur-sm">{children}</div>;
}

function Board({ g, inline }: { g: Game; inline?: boolean }) {
  const rows = [...g.fighters].sort((a, b) => b.kills - a.kills);
  return (
    <div className={`${inline ? "" : "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"} w-96 bg-card/90 p-4`}>
      <div className="mb-2 grid grid-cols-[1fr_3rem_3rem] font-display text-xs uppercase text-muted-foreground"><span>Player</span><span>K</span><span>D</span></div>
      {rows.map((f) => (
        <div key={f.id} className={`grid grid-cols-[1fr_3rem_3rem] py-1 ${f.id === 0 ? "text-primary" : ""}`}><span>{f.name}</span><span>{f.kills}</span><span>{f.deaths}</span></div>
      ))}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-sm">{label}
      <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)}
        className={`w-16 border px-2 py-1 font-display uppercase ${value ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>{value ? "On" : "Off"}</button>
    </label>
  );
}

function MapVote({ current, counts, mine, leading, onVote }: { current: MapId; counts: MapId[]; mine: MapId | null; leading: MapId; onVote: (m: MapId) => void }) {
  return (
    <div aria-label="Vote for next map" className="w-full space-y-2">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">Vote next map</div>
      <div className="grid grid-cols-3 gap-2">
        {MAP_ROTATION.map((m) => {
          const n = counts.filter((c) => c === m).length;
          return <button key={m} onClick={() => onVote(m)} aria-pressed={mine === m}
            className={`border px-3 py-2 text-left font-display uppercase ${mine === m ? "border-primary bg-primary/15" : "border-border hover:bg-secondary"}`}>
            <span className="block text-sm">{MAP_NAMES[m]}</span>
            <span className="block text-xs text-muted-foreground">{m === current ? "Just played" : ""}{counts.length > 0 ? `${m === current ? " · " : ""}${n} vote${n === 1 ? "" : "s"}` : ""}{leading === m ? " · next" : ""}</span>
          </button>;
        })}
      </div>
    </div>
  );
}
