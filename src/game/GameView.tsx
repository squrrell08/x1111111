import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MAP_ROTATION, embarking, createGame, step, resetRound, WEAPONS, TUNING, DEFAULT_LOADOUT, LOADOUT_SLOTS, SLOT_WEAPONS, normalizeLoadout, normalizeGadget, equipAttachments, weaponStats, equipGadget, weaponForSlot, isCloaked, scannedBy, GADGETS, isAiming, weaponSight, isScoped, aimingFov, MAP_NAMES, nextMap, TITANS, titanById, titanWeapon, canEmbark, type TitanId, type MapId, type Gadget, type Loadout, type Game, type Input, type Box } from "./sim";
import { supabase } from "@/integrations/supabase/client";
import { kdRatio, accountEmail, usernameError, guestName, profileFromRow, accountWeaponAvailable, GUEST_LOADOUT, GUEST_GADGET, type Profile } from "./account";
import { applyAttachments, ATTACHMENTS, attachmentSlotsFor, attachmentFits, attachmentDesc, attachmentById, type Attachments } from "./attachments";
import { SKINS, skinById, equipSkin, type Wallet } from "./economy";
import { TitanMesh, TitanArms, PilotFigure, PilotHands, titanScale, animateTitan, animatePilot } from "./Models";
import { createAudioWatcher } from "./gameAudio";
import { setVolume, unlockAudio } from "./sound";
import { PilotHud, TitanHud, GADGET_NAMES } from "./Hud";
import { GadgetIcon, WeaponIcon, TitanGlyph } from "./HudIcons";
import LobbyScene from "./LobbyScene";
/** Everything is unlocked for now: every player owns every skin. */
const ALL_SKINS: Wallet = { coins: 0, owned: SKINS.map((sk) => sk.id), equipped: "default" };
import WeaponModel from "./WeaponModel";
import { NetSession, listLobbies, lobbyLabel, MAX_PLAYERS, type LobbyInfo } from "./net";
import { AdminPanel } from "./AdminPanel";
import { Button } from "@/components/ui/button";

import { ACTIONS, DEFAULT_BINDS, swapBinding, actionHeld, keyLabel, type Action, type Binds } from "./bindings";

let binds: Binds = { ...DEFAULT_BINDS };
type Settings = { titan: TitanId; gadget: Gadget; binds: Binds; fov: number; sens: number; crossColor: string; crossSize: number; crossGap: number;
  shadows: boolean; textures: boolean; antialias: boolean; envLight: boolean; renderScale: number; fog: boolean; volume: number; otherTracers: boolean; freeLook: boolean; shipment: boolean };
const DEFAULTS: Settings = { titan: "ion", gadget: "grapple", binds: DEFAULT_BINDS, fov: 100, sens: 1, crossColor: "#ffd23f", crossSize: 7, crossGap: 4,
  shadows: true, textures: true, antialias: true, envLight: true, renderScale: 1.5, fog: true, volume: 0.6, otherTracers: true, freeLook: false, shipment: false };
const PERFORMANCE: Partial<Settings> = { shadows: false, textures: false, antialias: false, envLight: false, renderScale: 0.75, fog: false };
const KIND_COLORS = { floor: "#5a5d61", wall: "#8b8f94", bridge: "#d9a21b", booth: "#c8ccd0" } as const;

const keys = new Set<string>();
const mouse = { dx: 0, dy: 0 };

type TexStyle = "tile" | "rock" | "panel" | "ribs" | "hazard";
/** Procedural surface texture: base colour, fine grit, style-specific detail, then grime toward the bottom. */
function surfaceTexture(base: string, detail: string, style: TexStyle) {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d")!;
  x.fillStyle = base; x.fillRect(0, 0, N, N);
  if (style === "rock") for (let i = 0; i < 90; i++) { // blotches
    x.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.07})`;
    x.beginPath(); x.ellipse(Math.random() * N, Math.random() * N, 8 + Math.random() * 40, 4 + Math.random() * 18, Math.random() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 2600; i++) { const l = Math.random() < 0.5; x.fillStyle = `rgba(${l ? "255,255,255" : "0,0,0"},${Math.random() * 0.09})`; x.fillRect(Math.random() * N, Math.random() * N, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  x.strokeStyle = detail; x.fillStyle = detail;
  if (style === "tile") {
    for (let i = 0; i <= N; i += 64) { x.fillRect(i - 1, 0, 2, N); x.fillRect(0, i - 1, N, 2); }
    x.fillStyle = "rgba(255,255,255,0.06)"; for (let i = 0; i < N; i += 64) { x.fillRect(i + 1, 0, 1, N); x.fillRect(0, i + 1, N, 1); }
  } else if (style === "rock") {
    x.lineWidth = 1.5; for (let i = 0; i < 9; i++) { x.beginPath(); let px = Math.random() * N, py = Math.random() * N; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (Math.random() - 0.5) * 40; py += Math.random() * 30; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < N; i += 48) { x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(0, i + Math.random() * 10, N, 3); }
  } else if (style === "panel") {
    for (let py = 0; py < N; py += 64) for (let px = 0; px < N; px += 128) {
      const o = (py / 64) % 2 ? 64 : 0;
      x.strokeRect(px + o + 1, py + 1, 126, 62);
      x.fillStyle = "rgba(0,0,0,0.35)"; for (const [rx, ry] of [[6, 6], [120, 6], [6, 56], [120, 56]]) x.fillRect(px + o + rx!, py + ry!, 3, 3);
    }
    x.fillStyle = "rgba(0,0,0,0.25)"; for (let i = 0; i < 8; i++) x.fillRect(20 + i * 6, 150, 3, 26); // vent
    x.fillStyle = detail; x.fillRect(0, 100, N, 6);
  } else if (style === "ribs") {
    for (let i = 0; i < N; i += 32) { x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(i, 0, 6, N); x.fillStyle = "rgba(255,255,255,0.12)"; x.fillRect(i + 6, 0, 3, N); }
  } else {
    x.save(); x.beginPath(); x.rect(0, 0, N, N); x.clip();
    for (let i = -N; i < N * 2; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 24, 0); x.lineTo(i + 24 - N, N); x.lineTo(i - N, N); x.closePath(); x.fill(); }
    x.restore();
  }
  const gr = x.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(30,20,10,0.22)");
  x.fillStyle = gr; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(20,15,10,${Math.random() * 0.08})`; x.fillRect(Math.random() * N, Math.random() * N * 0.5, 2 + Math.random() * 3, 40 + Math.random() * 120); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const CONTAINER_COLORS = ["#b5452c", "#2f6b8a", "#c9902e", "#4d7a4a", "#7c7f86"] as const;

function MapMesh({ boxes, textures, shadows }: { boxes: Box[]; textures: boolean; shadows: boolean }) {
  const tex = useMemo(() => ({
    floor: surfaceTexture("#9a7552", "rgba(0,0,0,0.28)", "tile"),
    wall: surfaceTexture("#7d6450", "rgba(0,0,0,0.3)", "rock"),
    bridge: surfaceTexture("#d9a21b", "#2b2b2b", "hazard"),
    booth: surfaceTexture("#c3c7cb", "rgba(40,45,50,0.45)", "panel"),
    container: CONTAINER_COLORS.map((c) => surfaceTexture(c, "rgba(0,0,0,0.25)", "ribs")),
  }), []);
  return (
    <group>
      {boxes.map((b, i) => {
        const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
        const color = b.kind === "container" ? CONTAINER_COLORS[i % 5]! : KIND_COLORS[b.kind as keyof typeof KIND_COLORS] ?? "#888888";
        let map: THREE.Texture | null = null;
        if (textures) {
          map = (b.kind === "container" ? tex.container[i % 5]! : tex[b.kind as keyof typeof KIND_COLORS]).clone(); map.needsUpdate = true;
          const tile = b.kind === "floor" ? 8 : b.kind === "wall" ? 10 : 4;
          map.repeat.set(Math.max(sx, sz) / tile, b.kind === "floor" ? sz / tile : Math.max(1, sy / tile));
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
  const hatch = useRef<THREE.Mesh>(null);
  const ready = useRef(false);
  const tilt = useRef(0);
  const eyeHeight = useRef(TUNING.EYE);
  const titans = useRef<(THREE.Group | null)[]>([]);
  const titanArm = useRef<THREE.Group>(null);
  const runPhase = useRef(0), sprintPose = useRef(0);
  const pilotWalk = useRef<{ x: number; y: number; z: number; phase: number; speed: number }[]>([]);
  const walk = useRef<{ x: number; z: number; phase: number; speed: number }[]>([]);
  const audio = useMemo(() => createAudioWatcher(), []);
  useEffect(() => { setVolume(settings.volume); }, [settings.volume]);

  useFrame((_, rawDt) => {
    const g = game.current;
    const dt = Math.min(rawDt, 0.05);
    const p = g.fighters[0]!;
    const on = (a: Action) => actionHeld(settings.binds, keys, a), k = (a: Action) => (on(a) ? 1 : 0);
    const aimHeld = on("aim");
    // look
    const s = 0.0022 * settings.sens * (isAiming(p, aimHeld) ? aimingFov(p, aimHeld, settings.fov) / settings.fov : 1);
    p.yaw -= mouse.dx * s;
    const airborne = p.alive && !p.inTitan && !p.grounded && !p.wallNormal;
    if (settings.freeLook && airborne) {
      // free camera: pitch can roll past vertical for flips (yaw input reverses while upside down)
      const inverted = Math.cos(p.pitch) < 0;
      if (inverted) p.yaw += 2 * mouse.dx * s;
      p.pitch -= mouse.dy * s;
      p.pitch = Math.atan2(Math.sin(p.pitch), Math.cos(p.pitch)); // wrap to (-π, π]
    } else {
      if (Math.abs(p.pitch) > 1.5) {
        // landed mid-flip: re-express the view upright so aim direction is unchanged
        if (Math.cos(p.pitch) < 0) { p.pitch = Math.sign(p.pitch) * Math.PI - p.pitch; p.yaw += Math.PI; }
      }
      p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch - mouse.dy * s));
    }
    mouse.dx = mouse.dy = 0;
    const num = (["slot1", "slot2", "slot3", "slot4"] as const).findIndex(on);
    const inp: Input = {
      fwd: k("forward") - k("back"), right: k("right") - k("left"), jump: on("jump"),
      fire: on("shoot"), reload: on("reload"), weapon: weaponForSlot(p, num),
      slide: on("slide"), gadget: on("grapple"), titan: on("titan"), ability2: on("ability2"), aim: aimHeld, sprint: on("sprint") && !isAiming(p, aimHeld),
    };
    step(g, inp, dt);
    audio(g);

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
    cam.rotation.set(Math.abs(p.pitch) > 1.5 ? p.pitch : Math.max(-1.5, Math.min(1.5, p.pitch + p.recoil.pitch)), p.yaw + p.recoil.yaw, tilt.current, "YXZ");
    // boarding: climb up the titan's front facing it, swing round into the cockpit, hatch closes to black then opens
    let fade = 0;
    if (embarking(g, p) && p.embarkFrom) {
      const u = (g.time - p.embarkAt) / TUNING.TITAN_EMBARK_TIME, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const from = new THREE.Vector3(p.embarkFrom.x, p.embarkFrom.y + TUNING.EYE, p.embarkFrom.z);
      const chest = new THREE.Vector3(p.pos.x + fx * TUNING.TITAN_RADIUS * 1.3, p.pos.y + TUNING.TITAN_HEIGHT * 0.5, p.pos.z + fz * TUNING.TITAN_RADIUS * 1.3);
      const seat = new THREE.Vector3(p.pos.x, p.pos.y + TUNING.TITAN_EYE, p.pos.z);
      const ease = (x: number) => x * x * (3 - 2 * x);
      if (u < 0.45) { const k = ease(u / 0.45); cam.position.lerpVectors(from, chest, k); cam.position.y += Math.sin(k * Math.PI) * 1.5; cam.rotation.set(0.25 - k * 0.15, p.yaw + Math.PI, 0, "YXZ"); }
      else if (u < 0.75) { const k = ease((u - 0.45) / 0.3); cam.position.lerpVectors(chest, seat, k); cam.rotation.set(0.1 - k * 0.1, p.yaw + Math.PI * (1 - k), Math.sin(k * Math.PI) * 0.15, "YXZ"); fade = k; }
      else { cam.position.copy(seat); cam.rotation.set(0, p.yaw, 0, "YXZ"); fade = 1 - (u - 0.75) / 0.25; }
      eyeHeight.current = TUNING.TITAN_EYE;
    }
    // rodeo: hunched over the hatch, looking down, shaking harder as the plate comes loose
    if (p.rodeo !== null && p.alive) {
      const k = Math.min(1, (g.time - p.rodeoAt) / TUNING.RODEO_TIME), sh = (0.01 + k * 0.035);
      cam.position.y = p.pos.y + 0.9;
      cam.rotation.set(-0.85 + Math.sin(g.time * 23) * sh, p.yaw + Math.sin(g.time * 31) * sh, Math.sin(g.time * 17) * sh * 2, "YXZ");
    }
    if (hatch.current) {
      hatch.current.visible = fade > 0.01;
      hatch.current.position.copy(cam.position).add(new THREE.Vector3(0, 0, -0.2).applyQuaternion(cam.quaternion)); hatch.current.quaternion.copy(cam.quaternion);
      (hatch.current.material as THREE.MeshBasicMaterial).opacity = Math.min(1, fade);
    }

    const lerpK = 1 - Math.exp(-12 * dt);
    g.fighters.slice(1).forEach((f, i) => {
      if (f.remote && f.target) {
        const tg = f.target;
        if (Math.hypot(tg.x - f.pos.x, tg.y - f.pos.y, tg.z - f.pos.z) > 5) f.pos = { ...tg };
        else { f.pos.x += (tg.x - f.pos.x) * lerpK; f.pos.y += (tg.y - f.pos.y) * lerpK; f.pos.z += (tg.z - f.pos.z) * lerpK; }
      }
      const m = bots.current[i]; if (!m) return;
      m.visible = f.alive && !f.inTitan; m.position.set(f.pos.x, f.pos.y, f.pos.z); m.rotation.y = f.yaw;
      const PS = TUNING.PILOT_SCALE; // remote pilots render slightly larger so they read better at range
      m.scale.set(PS, PS * (f.sliding ? TUNING.SLIDE_HEIGHT / TUNING.HEIGHT : 1), PS);
      // free-cam flips: pitch past ~70° rolls the whole body around its middle so others see the flip
      const ap = Math.abs(f.pitch), blend = Math.min(1, Math.max(0, (ap - 1.0) / 0.6)), flip = f.pitch * blend * blend * (3 - 2 * blend);
      m.rotation.order = "YXZ"; m.rotation.x = flip;
      if (flip) {
        const mid = new THREE.Vector3(0, 0.9 * PS, 0), turned = mid.clone().applyEuler(m.rotation);
        m.position.set(f.pos.x + mid.x - turned.x, f.pos.y + mid.y - turned.y, f.pos.z + mid.z - turned.z);
      }
      const pw = (pilotWalk.current[i] ??= { x: f.pos.x, y: f.pos.y, z: f.pos.z, phase: 0, speed: 0 });
      const vy = (f.pos.y - pw.y) / Math.max(dt, 1e-3); pw.y = f.pos.y;
      const spd = Math.hypot(f.pos.x - pw.x, f.pos.z - pw.z) / Math.max(dt, 1e-3); pw.x = f.pos.x; pw.z = f.pos.z;
      pw.speed += (Math.min(1, spd / 10) - pw.speed) * Math.min(1, dt * 10); pw.phase += dt * (6 + spd * 0.9) * (pw.speed > 0.05 ? 1 : 0);
      const fig = m.children[0]; if (fig) animatePilot(fig, pw.phase, f.sliding ? 0 : pw.speed, f.remote ? Math.abs(vy) > 2 && !f.wallNormal : !f.grounded && !f.wallNormal);
      // cloak hides the body behind a faint shimmer; an active scan shows enemies through walls
      if (f.rodeo !== null && fig) {
        // rodeo: crouched on the titan's back, yanking at the hatch
        const rider = g.fighters.find((o) => o.inTitan && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < TUNING.TITAN_RADIUS * 1.5);
        if (rider) m.rotation.y = rider.yaw;
        fig.rotation.x = 0.7 + Math.sin(g.time * 18) * 0.12; fig.position.y = -0.25 + Math.abs(Math.sin(g.time * 18)) * 0.06;
      }
      const cloaked = isCloaked(g, f), scanned = scannedBy(g, p, f);
      m.children.forEach((c, ci) => { c.visible = ci < 3 ? !cloaked : ci === 3 ? cloaked && !scanned : scanned; });
    });
    // titans: falling from the sky, parked, or piloted (the local pilot's own titan is hidden while inside)
    g.fighters.forEach((f, i) => {
      const m = titans.current[i]; if (!m) return;
      const t = f.titan;
      const eu = embarking(g, f) ? (g.time - f.embarkAt) / TUNING.TITAN_EMBARK_TIME : -1;
      m.visible = !!t && !(i === 0 && f.inTitan && (eu < 0 || eu > 0.7));
      if (!t) return;
      const src = f.inTitan ? f.pos : t.pos, drop = Math.max(0, t.landAt - g.time) * 40;
      // boarding: the titan kneels to take its pilot, then stands back up
      const kneel = eu >= 0 ? Math.sin(Math.min(1, eu) * Math.PI) : 0;
      m.position.set(src.x, src.y + drop - kneel * TUNING.TITAN_HEIGHT * 0.18, src.z); m.rotation.y = f.inTitan ? f.yaw : t.yaw;
      m.rotation.order = "YXZ"; m.rotation.x = -kneel * 0.3;
      const spec = titanById(f.titanId), sc = titanScale(spec.id), S = TUNING.TITAN_SIZE;
      m.scale.set(sc * S, S, sc * S);
      const body = m.children.find((c) => c.name === spec.id) as THREE.Group | undefined;
      m.children.forEach((c) => { c.visible = c === body; });
      // running animation from how far the titan moved this frame
      const wk = (walk.current[i] ??= { x: src.x, z: src.z, phase: 0, speed: 0 });
      const v = Math.hypot(src.x - wk.x, src.z - wk.z) / Math.max(dt, 1e-3); wk.x = src.x; wk.z = src.z;
      wk.speed += (Math.min(1, v / 9) - wk.speed) * (1 - Math.exp(-8 * dt)); wk.phase += dt * (2 + v * 0.9);
      const rig = body?.children[0] as THREE.Group | undefined; if (rig) animateTitan(rig, wk.phase, wk.speed);
      if (rig) {
        const bs = rig.getObjectByName("bigsword"), eg = rig.getObjectByName("extgun"), vx = rig.getObjectByName("vortex");
        const swordOut = f.inTitan && f.titanMode && f.titanId === "ronin";
        if (bs) { bs.visible = swordOut; bs.rotation.x = f.titanBlocking ? 1.6 : 0.9; bs.rotation.z = f.titanBlocking ? 1.3 : 0; }
        if (eg) eg.visible = !swordOut;
        if (vx) vx.visible = f.inTitan && f.titanMode && f.titanId === "ion";
      }
    });
    tracers.current.forEach((m, i) => {
      if (!m) return; const t = g.tracers[i];
      m.visible = !!t && (t.byPlayer || settings.otherTracers); if (!t) return;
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
      const spd = Math.hypot(p.vel.x, p.vel.z), moving = Math.min(1, spd / 9) * (p.grounded && !p.sliding ? 1 : 0);
      runPhase.current += dt * (7 + spd * 0.55) * (moving > 0.05 ? 1 : 0);
      const sprintT = p.sprinting && moving > 0.3 && !WEAPONS[p.weapon]?.melee ? 1 : 0;
      sprintPose.current += (sprintT - sprintPose.current) * (1 - Math.exp(-10 * dt));
      const rp = runPhase.current, sp = sprintPose.current;
      const bob = Math.abs(Math.sin(rp)) * 0.03 * moving * (1 + sp);
      // procedural reload: tilt and dip, mag out low, slap back up, settle; draw rises from below after a swap
      const rTime = weaponStats(p, p.weapon)?.reload ?? 1, rr = p.reloadUntil ? Math.max(0, Math.min(1, 1 - (p.reloadUntil - g.time) / rTime)) : -1;
      const reloadDip = rr < 0 ? 0 : rr < 0.25 ? rr / 0.25 * 0.18 : rr < 0.6 ? 0.18 + Math.sin((rr - 0.25) / 0.35 * Math.PI) * 0.04 : rr < 0.72 ? 0.18 - (rr - 0.6) / 0.12 * 0.24 : rr < 0.8 ? -0.06 : -0.06 * (1 - (rr - 0.8) / 0.2);
      const reloadTilt = rr < 0 ? 0 : Math.sin(Math.min(1, rr / 0.85) * Math.PI) * 0.6;
      const drawT = Math.min(1, Math.max(0, (g.time - p.drawnAt) / 0.3)), draw = (1 - drawT) ** 2;
      const chargeShake = p.chargeStart ? Math.min(1, (g.time - p.chargeStart) / TUNING.CHARGE_TIME) * 0.004 * Math.sin(g.time * 90) : 0;
      const held = gun.current.children[0];
      const melee = WEAPONS[p.weapon]?.melee;
      const swing = melee ? Math.sin(Math.min(1, Math.max(0, (p.nextShot - g.time) / 0.6)) * Math.PI) : 0;
      if (held) {
        const aiming = isAiming(p, aimHeld);
        const hipX = Math.min(0.28, cam.aspect * 0.18);
        const target = new THREE.Vector3(aiming && !melee ? 0 : hipX - swing * 0.12, (aiming && !melee ? -0.12 : -0.26) - (aiming ? bob * 0.15 : bob) - reloadDip, -0.55 + (melee ? -swing * 0.25 : kick * 0.2));
        held.position.lerp(target, 1 - Math.exp(-20 * dt));
        const sway = Math.sin(rp) * moving * (0.02 + sp * 0.04);
        held.position.x += sway + chargeShake; held.position.y -= sp * 0.06 + draw * 0.35;
        held.rotation.z = melee ? -swing * 0.5 : sway * 2 + sp * 0.55 + reloadTilt;
        held.rotation.y = sp * 0.75 + Math.cos(rp) * moving * 0.03;
        held.rotation.x = -sp * 0.25 + Math.sin(rp * 2) * moving * 0.02 - draw * 0.9 + (rr >= 0.6 && rr < 0.8 ? 0.12 : 0);
      }
      gun.current.visible = p.alive && !p.inTitan && !isScoped(p, aimHeld);
    }
    if (titanArm.current) {
      titanArm.current.visible = p.alive && p.inTitan && (!embarking(g, p) || g.time - p.embarkAt > TUNING.TITAN_EMBARK_TIME * 0.75);
      titanArm.current.position.copy(cam.position); titanArm.current.quaternion.copy(cam.quaternion);
      const kick = Math.min(0.1, Math.max(0, p.titanNextShot - g.time));
      const arm = titanArm.current.children[0];
      const run = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9), sway = Math.sin(g.time * 7) * 0.06 * run;
      const dash = g.time < p.titanDashUntil ? 0.25 : 0;
      if (arm) arm.children.forEach((c) => { c.visible = c.name === p.titanId; });
      const fpv = arm?.getObjectByName(p.titanId);
      if (fpv) {
        const sword = p.titanId === "ronin" && p.titanMode, fpgun = fpv.getObjectByName("fpgun"), fps = fpv.getObjectByName("fpsword"), vx = fpv.getObjectByName("fpvortex");
        if (fpgun) fpgun.visible = !sword;
        if (vx) vx.visible = p.titanId === "ion" && p.titanMode;
        if (fps) {
          fps.visible = sword;
          const sw = Math.max(0, Math.min(1, (p.titanNextShot - g.time) / 0.8)); // 1 at swing start → 0
          const arc = Math.sin(sw * Math.PI);
          // idle: blade raised up and forward; swing: wind up high then chop down across; block: blade held flat across the view
          const wind = sw > 0.75 ? (sw - 0.75) * 4 : 0, chop = sw <= 0.75 ? Math.sin((sw / 0.75) * Math.PI) : 0;
          const tx = p.titanBlocking ? 1.3 : 1.0 + wind * 0.5 - chop * 1.1;
          fps.rotation.x += (tx - fps.rotation.x) * (1 - Math.exp(-22 * dt));
          fps.rotation.z += ((p.titanBlocking ? 1.4 : 0.15 + chop * 0.5) - fps.rotation.z) * (1 - Math.exp(-22 * dt));
          fps.rotation.y += ((p.titanBlocking ? 0 : -0.15 + chop * 0.35 + arc * 0) - fps.rotation.y) * (1 - Math.exp(-22 * dt));
          fps.position.x += ((p.titanBlocking ? -0.9 : 0) - fps.position.x) * (1 - Math.exp(-14 * dt));
        }
      }
      if (arm) { arm.scale.setScalar(0.7); arm.position.set(Math.min(0.45, cam.aspect * 0.4) + sway, -0.45 - Math.abs(sway) * 0.8 - (p.titanReloadUntil ? 0.4 : 0) - dash * 0.4, -1.6 + kick * 2 + dash); arm.rotation.z = sway * 0.5; }
    }
    if (!ready.current) { ready.current = true; gl.domElement.parentElement?.setAttribute("data-scene-ready", "1"); onReady(); }
  });

  return (
    <>
      <color attach="background" args={["#c9b49a"]} />
      {settings.fog && <fog attach="fog" args={["#c9b49a", 50, 170]} />}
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
          <PilotFigure body={skinById(f.skin).body} visor={skinById(f.skin).visor} armed={false} shadows={settings.shadows} />
          <group />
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
      <mesh ref={hatch} visible={false} renderOrder={999}>
        <planeGeometry args={[2, 2]} /><meshBasicMaterial color="#000000" transparent opacity={0} depthTest={false} depthWrite={false} />
      </mesh>
      <mesh ref={rope} visible={false}>
        <boxGeometry args={[0.03, 0.03, 1]} />
        <meshBasicMaterial color="#2b2b2b" />
      </mesh>
      {game.current.fighters.map((f, i) => <group key={`titan-${f.id}`} ref={(el) => { titans.current[i] = el; if (el) el.visible = false; }}>
        {(["ion", "legion", "ronin"] as const).map((v) => <group key={v} name={v}><TitanMesh variant={v} shadows={settings.shadows} /></group>)}
      </group>)}
      <TitanArms ref={titanArm} />
      <group ref={gun}>
        <group>
          <Suspense fallback={null}><WeaponModel weapon={game.current.fighters[0]?.weapon ?? 0} textures={settings.textures} /></Suspense>
          <PilotHands weapon={game.current.fighters[0]?.weapon ?? 0} skin={game.current.fighters[0]?.skin ?? "default"} />
        </group>
      </group>
    </>
  );
}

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
  const [wallet, setWalletState] = useState<Wallet>(ALL_SKINS);
  const [open, setOpen] = useState<string | null>(null);
  const rewarded = useRef("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authUser, setAuthUser] = useState(""); const [authPass, setAuthPass] = useState(""); const [authMsg, setAuthMsg] = useState("");
  const [name, setName] = useState("Player");
  const guestCallsign = useRef("Pilot-000");
  const applyProfile = (pr: Profile | null) => {
    setProfile(pr);
    if (pr) { setWalletState(pr.wallet); setLoadout(pr.loadout); setName(pr.displayName); setSettings((st) => ({ ...st, gadget: pr.gadget })); }
    else { setWalletState((w) => ({ ...ALL_SKINS, equipped: w.equipped })); setLoadout({ ...GUEST_LOADOUT }); setName(guestCallsign.current); setSettings((st) => ({ ...st, gadget: GUEST_GADGET })); }
  };
  const loadProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { applyProfile(null); setIsAdmin(false); return; }
    const { data: admin } = await supabase.rpc("is_admin");
    setIsAdmin(admin === true);
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    applyProfile(data ? profileFromRow(data, admin === true) : null);
  };
  const savePlayer = async (over: { name?: string; equipped?: string; loadout?: Loadout; gadget?: Gadget }) => {
    if (!profile) return;
    const { data } = await supabase.rpc("save_player", { _display_name: over.name ?? name, _equipped: over.equipped ?? wallet.equipped, _loadout: over.loadout ?? loadout, _gadget: over.gadget ?? settings.gadget });
    if (data) applyProfile(profileFromRow(data, isAdmin));
  };
  const setAttachment = async (weapon: number, slot: string, id: string | null) => {
    if (!profile || !accountWeaponAvailable(weapon, isAdmin)) return;
    // one attachment per weapon: picking one replaces whatever was there
    const cur: Record<string, string> = id ? { [slot]: id } : {};
    const next: Attachments = { ...profile.attachments, [weapon]: cur };
    setProfile({ ...profile, attachments: next });
    const { data } = await supabase.rpc("save_attachments", { _att: next });
    if (data) applyProfile(profileFromRow(data, isAdmin));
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
    g.fighters[0]!.skin = wallet.equipped;
    if (profile) equipAttachments(g.fighters[0]!, profile.attachments, isAdmin);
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

  // admin joke map: the admin client asks the lobby to play Shipment from the next match
  useEffect(() => { if (net.current) net.current.forceShipment = isAdmin && settings.shipment; });
  const lock = () => { unlockAudio(); wrap.current?.querySelector("canvas")?.requestPointerLock?.(); setScreen("playing"); };
  const startMatch = () => { net.current?.close(); net.current = null; setRoomInUrl(null); game.current = createGame("bots", "You", profile ? loadout : GUEST_LOADOUT, profile ? settings.gadget : GUEST_GADGET, isAdmin && settings.shipment ? "shipment" : practiceMap.current); game.current.fighters[0]!.skin = wallet.equipped; if (profile) equipAttachments(game.current.fighters[0]!, profile.attachments, isAdmin); game.current.fighters[0]!.titanId = profile ? settings.titan : "ion"; lock(); };
  const selectWeapon = (slot: keyof Loadout, id: number) => {
    if (!profile || !accountWeaponAvailable(id, isAdmin)) return;
    const next = normalizeLoadout({ ...loadout, [slot]: id });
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
        // stats are credited by the backend from verified deaths in online matches
        if (profile && g.mode === "online") {
          const session = net.current;
          void (async () => { if (won && session) await session.claimWin(); await loadProfile(); })();
        }
      }
    }
  }, [g, g.over]);
  // weapon name/description card shown for a few seconds after boarding
  const titanIntro = useRef({ inTitan: false, at: -10 });
  if (p.inTitan !== titanIntro.current.inTitan) titanIntro.current = { inTitan: p.inTitan, at: p.inTitan ? g.time : -10 };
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
            {!p.inTitan && (!aiming || sight === "focus") && [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y], i) => (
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
          {p.inTitan && p.titan
            ? <TitanHud g={g} p={p} binds={settings.binds} timerText={timerText} leader={sorted[0]!} lobbyText={ns ? `${lobbyLabel(ns.code)} · ${ns.roster.length}/${MAX_PLAYERS}` : MAP_NAMES[g.mapId]} introAt={titanIntro.current.at} />
            : <PilotHud g={g} p={p} binds={settings.binds} timerText={timerText} leader={sorted[0]!} lobbyText={ns ? `${lobbyLabel(ns.code)} · ${ns.roster.length}/${MAX_PLAYERS}` : MAP_NAMES[g.mapId]} />}
          {ns && ns.match.status === "waiting" && ns.status === "connected" && <div className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 font-display text-sm uppercase text-hud">Need 2 players to start</div>}
          {showBoard && <Board g={g} />}
        </>
      )}

      {g.over && (
        <Overlay>
          <h2 className="font-display text-5xl uppercase">{g.over.winners.length > 1 ? "Draw" : g.over.winners[0] === "You" ? "Victory" : `${g.over.winners[0] ?? ""} wins`}</h2>
          <p className="text-muted-foreground">{g.over.reason}</p>
          {g.mode !== "online" && <p className="text-sm text-muted-foreground">Bot matches don't count toward stats.</p>}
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
        <div className="absolute inset-0 flex flex-col bg-lobby md:flex-row">
          <LobbyScene titan={settings.titan} skin={wallet.equipped} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-lobby via-transparent to-lobby/70" />
          <nav className="relative flex shrink-0 flex-row flex-wrap items-center gap-1 p-4 md:w-72 md:flex-col md:items-stretch md:p-8" aria-label="Main menu">
            <h1 className="hidden font-display text-5xl uppercase leading-none tracking-tight text-hud md:block">Project<br /><span className="text-hud-warn">Gamma</span></h1>
            <p className="mb-8 mt-2 hidden text-xs uppercase tracking-[0.3em] text-hud/60 md:block">Alpha 0.4 · online FFA</p>
            {(["play", "loadout", "skins", "settings", "account", ...(isAdmin ? ["admin" as const] : [])] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`lobby-nav-item px-4 py-2 text-left font-display text-base uppercase tracking-[0.15em] transition-colors md:text-2xl ${tab === t ? "bg-hud text-hud-panel" : "text-hud hover:bg-hud/15"}`}>{t}</button>
            ))}
            <div className="mt-auto hidden border-l-2 border-hud-accent pl-3 md:block">
              <div className="font-display text-xl uppercase text-hud">{name}</div>
              <div className="text-xs uppercase tracking-widest text-hud/60">{titanById(settings.titan).name} · {skinById(wallet.equipped).name}</div>
            </div>
          </nav>
          <div className={`relative flex flex-1 overflow-hidden p-4 md:p-8 ${tab === "play" ? "items-end justify-end" : "justify-end"}`}>
          <div className={`w-full overflow-auto border-l-2 border-hud-accent bg-hud-panel/85 p-5 text-hud backdrop-blur-sm md:p-7 ${tab === "play" ? "max-w-sm" : "max-w-xl"}`}>
            {tab === "play" && (
              <div className="space-y-4">
                <h2 className="font-display text-3xl uppercase">Free-for-all</h2>
                <p className="text-sm text-hud/70">First to {TUNING.KILLS_TO_WIN} kills or most kills after 5 minutes on {MAP_NAMES.exoplanet}.</p>
                <label className="block text-sm">Callsign
                  <input className="mt-1 block w-full border border-hud/30 bg-hud-panel px-3 py-2 disabled:opacity-60" maxLength={16} value={name} disabled={!profile}
                    onChange={(e) => setName(e.target.value)} onBlur={() => void savePlayer({ name })} />
                  {!profile && <span className="mt-1 block text-xs text-hud/60">Sign in to change your callsign.</span>}</label>
                <div aria-label="Server browser" className="space-y-2">
                  {(lobbies ?? []).map((l) => {
                    const full = l.players >= MAX_PLAYERS;
                    const st = l.status === "live" ? `Live · ${Math.floor(l.remaining / 60)}:${String(l.remaining % 60).padStart(2, "0")} left` : l.status === "ended" ? "Post-game" : l.status === "waiting" ? "Waiting for players" : "Empty";
                    return <div key={l.code} className="border border-hud/30 p-3">
                      <div className="flex items-baseline justify-between font-display uppercase"><span className="text-xl">{lobbyLabel(l.code)}</span><span className="text-hud/70">{l.players}/{MAX_PLAYERS}</span></div>
                      <div className="text-xs text-hud/60">{l.players > 0 ? MAP_NAMES[l.mapId] : MAP_NAMES.exoplanet} · {st}</div>
                      <button className="lobby-nav-item mt-3 w-full bg-hud-warn px-4 py-3 font-display text-xl uppercase tracking-widest text-hud-panel hover:brightness-110 disabled:opacity-50" disabled={full} onClick={() => startOnline(l.code)}>{full ? "Full" : "Join match"}</button>
                    </div>;
                  })}
                  {!lobbies && <p className="text-sm text-hud/60">Loading lobby…</p>}
                  {netMsg && <p className="text-sm text-hud-warn">{netMsg}</p>}
                </div>
                <button className="w-full border border-hud/40 px-4 py-2 font-display uppercase tracking-widest hover:bg-hud/15" onClick={startMatch}>Practice vs bots</button>
                <p className="text-[11px] leading-relaxed text-hud/50">WASD move · Space jump / double jump / titan dash · Ctrl slide · {keyLabel(settings.binds.grapple)} gadget · {keyLabel(settings.binds.titan)} titan · Tab scores · Esc pause</p>
              </div>
            )}
            {tab === "loadout" && (() => {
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
              const statLine = (id: number) => { const wp = profile ? applyAttachments(WEAPONS[id]!, profile.attachments[id], isAdmin) : WEAPONS[id]!; return wp.melee ? "One-hit kill · 2.4 m" : `${wp.damage}${wp.pellets > 1 ? `×${wp.pellets}` : ""} dmg · ${wp.mag} mag · ${wp.rocket ? `${wp.rocket.radius} m blast` : `${wp.rpm} rpm`}${wp.titanMult ? ` · ×${wp.titanMult} vs titans` : ""}`; };
              const rows: { key: string; label: string; title: string; sub: string; weapon?: number }[] = [
                ...LOADOUT_SLOTS.map((slot) => ({ key: slot, label: slot === "antiTitan" ? "anti-titan" : slot, title: WEAPONS[loadout[slot]]!.name, sub: statLine(loadout[slot]), weapon: loadout[slot] })),
                { key: "gadget", label: "gadget", title: gadgetName(settings.gadget), sub: gadgetDesc(settings.gadget) },
                { key: "titan", label: "titan", title: titanById(settings.titan).name, sub: titanDesc(settings.titan) },
              ];
              return <div className="space-y-3">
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
                        <span className="grid w-16 shrink-0 place-items-center text-hud" aria-hidden>{row.weapon !== undefined ? <WeaponIcon id={row.weapon} width={60} /> : row.key === "gadget" ? <GadgetIcon gadget={settings.gadget} /> : <TitanGlyph size={30} />}</span>
                        <span className="hidden w-24 shrink-0 font-display text-xs uppercase tracking-widest text-muted-foreground sm:block">{row.label}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-xl uppercase leading-tight">{row.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{row.sub}</span>
                          {slots.length > 0 && (() => { const cur = attachmentById(Object.values(att)[0]); return <span className={`mt-1 inline-block border px-1.5 text-[10px] uppercase ${cur ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>{cur?.name ?? "No attachment"}</span>; })()}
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
                            : SLOT_WEAPONS[row.key as keyof Loadout].filter((id) => accountWeaponAvailable(id, isAdmin)).map((id) => <button key={id} type="button" aria-pressed={row.weapon === id}
                                onClick={() => selectWeapon(row.key as keyof Loadout, id)}
                                className={`border px-3 py-1.5 text-left ${row.weapon === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>
                                <span className="block font-display text-sm uppercase">{WEAPONS[id]!.name}</span><span className="block text-[10px] opacity-80">{WEAPONS[id]!.cls}</span></button>)}
                        </div>
                        {slots.length > 0 && <div className="space-y-2 border-t border-border pt-3" aria-label="Attachments">
                          <div className="font-display text-xs uppercase tracking-widest text-muted-foreground">Attachments · {WEAPONS[row.weapon!]!.name}</div>
                          <p className="text-[11px] text-muted-foreground">One attachment per weapon.</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="button" aria-pressed={!Object.keys(att).length} onClick={() => void setAttachment(row.weapon!, "muzzle", null)} className={`border px-2 py-1 text-xs ${!Object.keys(att).length ? "border-primary text-primary" : "border-border hover:bg-secondary"}`}>None</button>
                            {ATTACHMENTS.filter((a) => attachmentFits(WEAPONS[row.weapon!], a)).map((a) => { const on = att[a.slot] === a.id; return <button key={a.id} type="button" aria-pressed={on} title={attachmentDesc(WEAPONS[row.weapon!], a, isAdmin)}
                              onClick={() => void setAttachment(row.weapon!, a.slot, a.id)}
                              className={`border px-2 py-1 text-left text-xs ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>
                              {a.name} <span className="opacity-75">· {attachmentDesc(WEAPONS[row.weapon!], a, isAdmin)}</span></button>; })}
                          </div>
                        </div>}
                      </div>}
                    </section>;
                  })}
                </div>
              </div>;
            })()}
            {tab === "skins" && (
              <div className="space-y-3">
                <h2 className="font-display text-3xl uppercase">Skins</h2>
                <p className="text-xs text-muted-foreground">Every skin is unlocked for everyone.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SKINS.map((sk) => {
                    const owned = wallet.owned.includes(sk.id), equipped = wallet.equipped === sk.id;
                    return <Button key={sk.id} variant="ghost" disabled={!owned} aria-label={`${owned ? "Equip" : "Locked"} ${sk.name}`}
                      onClick={async () => {
                        if (owned) { setWallet(equipSkin(wallet, sk.id)); if (profile) void savePlayer({ equipped: sk.id }); }
                      }}
                      className={`h-auto min-h-20 justify-start gap-3 rounded-none border px-4 py-3 text-left whitespace-normal ${equipped ? "border-primary bg-primary/10" : "border-border"}`}>
                      <span className="h-12 w-8 shrink-0 rounded-full border border-border" style={{ background: sk.body, boxShadow: `inset 0 -6px 0 ${sk.visor}` }} />
                      <span className="flex flex-col"><span className="font-display text-lg uppercase">{sk.name}</span>
                        <span className="text-xs text-muted-foreground">{equipped ? "Equipped" : "Click to equip"}</span></span>
                    </Button>;
                  })}
                </div>
              </div>
            )}
            {tab === "account" && (
              <div className="space-y-4">
                <h2 className="font-display text-3xl uppercase">Account</h2>
                {profile ? (
                  <div className="space-y-3 border border-border p-4">
                    <p>Signed in as <b className="text-primary">{profile.username}</b></p>
                    <dl aria-label="Career stats" className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                      {[["Kills", profile.stats.kills], ["Deaths", profile.stats.deaths], ["K/D", kdRatio(profile.stats)], ["Assists", profile.stats.assists], ["Damage", profile.stats.damage]].map(([k, v]) => (
                        <div key={k} className="bg-card/60 px-2 py-2"><dt className="text-xs uppercase text-muted-foreground">{k}</dt><dd className="font-display text-2xl">{v}</dd></div>))}
                    </dl>
                    <p className="text-xs text-muted-foreground">Online matches only. Bot matches don't count.</p>
                    <button className="btn-ghost" onClick={signOut}>Sign out</button>
                  </div>
                ) : (
                  <form className="space-y-3 border border-border p-4" onSubmit={(e) => { e.preventDefault(); void submitAuth(); }}>
                    <p className="text-sm text-muted-foreground">No email needed. Accounts track career stats, pick a callsign and customise loadouts. Guests play as {guestCallsign.current} with the default kit.</p>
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
              <div className="space-y-6">
                <h2 className="font-display text-3xl uppercase">Settings</h2>
                <Slider label="Volume" min={0} max={1} step={0.05} value={settings.volume} onChange={(v) => { unlockAudio(); setSettings({ ...settings, volume: v }); }} />
                <Slider label="Field of view" min={70} max={120} step={1} value={settings.fov} onChange={(v) => setSettings({ ...settings, fov: v })} />
                {isAdmin && <Toggle label="Admin: Shipment joke map (practice now, online from the next match)" value={settings.shipment} onChange={(v) => setSettings({ ...settings, shipment: v })} />}
                <Toggle label="Free camera in the air (flips)" value={settings.freeLook} onChange={(v) => setSettings({ ...settings, freeLook: v })} />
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
                <Toggle label="Show other players' bullet tracers" value={settings.otherTracers} onChange={(v) => setSettings({ ...settings, otherTracers: v })} />
                <Slider label="Render resolution" min={0.5} max={2} step={0.25} value={settings.renderScale} onChange={(v) => setSettings({ ...settings, renderScale: v })} />
                <div className="flex gap-3">
                  <button className="btn-ghost" onClick={() => setSettings({ ...settings, ...PERFORMANCE })}>Max performance</button>
                  <button className="btn-ghost" onClick={() => setSettings(DEFAULTS)}>Reset to defaults</button>
                </div>
              </div>
            )}
          </div>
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
