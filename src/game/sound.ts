// Procedural game audio via Web Audio: no files, every effect is synthesized from noise and oscillators.
let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
let volume = 0.6;
/** World sounds pass through this filter so they can be muffled inside a titan cockpit. */
let world: BiquadFilterNode | null = null;

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    world = ctx.createBiquadFilter(); world.type = "lowpass"; world.frequency.value = 20000; world.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}
export function setVolume(v: number) { volume = Math.max(0, Math.min(1, v)); if (master) master.gain.value = volume; }
/** Call from a user gesture so browsers allow playback. */
export function unlockAudio() { ac(); }

type Env = { vol: number; attack?: number; decay: number };
let verb: ConvolverNode | null = null;
/** Short synthetic room reverb so shots have a tail instead of a dry click. */
function reverb(c: AudioContext) {
  if (verb || !master) return verb;
  verb = c.createConvolver();
  const len = Math.floor(c.sampleRate * 1.2), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
  verb.buffer = ir; const g = c.createGain(); g.gain.value = 0.35; verb.connect(g).connect(master); return verb;
}
/** Output for a world sound: far sounds get muffled and wetter. */
function out(c: AudioContext, dist: number, wet = 0.25): AudioNode {
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.max(700, 16000 / (1 + dist / 8));
  lp.connect(world ?? master!);
  const r = reverb(c); if (r) { const s = c.createGain(); s.gain.value = Math.min(0.9, wet + dist / 80); lp.connect(s).connect(r); }
  return lp;
}
function burst(filterType: BiquadFilterType, freq: number, env: Env, gainMul = 1, freqEnd?: number, dest?: AudioNode, delay = 0) {
  const c = ac(); if (!c || !master || !noise) return;
  const t = c.currentTime + delay, src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = c.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + env.decay);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, env.vol * gainMul), t + (env.attack ?? 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, t + env.decay);
  src.connect(f).connect(g).connect(dest ?? master); src.start(t, Math.random() * 0.5); src.stop(t + env.decay + 0.05);
}
function tone(type: OscillatorType, from: number, to: number, env: Env, gainMul = 1, dest?: AudioNode, delay = 0) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + delay, o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + env.decay);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, env.vol * gainMul), t + (env.attack ?? 0.002));
  g.gain.exponentialRampToValueAtTime(0.0001, t + env.decay);
  o.connect(g).connect(dest ?? master); o.start(t); o.stop(t + env.decay + 0.05);
}
/** Distance falloff for world sounds. */
const fall = (dist: number) => Math.max(0.03, 1 / (1 + dist / 10));

/** Gun voice: supersonic crack + muzzle blast body + low chest thump + mechanical action click. */
type Gun = { crack: number; body: number; bodyDecay: number; thump: number; thumpDecay: number; vol: number; mech?: number };
const GUNS: Record<string, Gun> = {
  "Assault rifle": { crack: 0.55, body: 2400, bodyDecay: 0.16, thump: 110, thumpDecay: 0.1, vol: 0.8, mech: 0.05 },
  SMG: { crack: 0.4, body: 2800, bodyDecay: 0.1, thump: 140, thumpDecay: 0.07, vol: 0.6, mech: 0.06 },
  LMG: { crack: 0.6, body: 2000, bodyDecay: 0.2, thump: 90, thumpDecay: 0.13, vol: 0.9, mech: 0.05 },
  "Marksman rifle": { crack: 0.8, body: 2000, bodyDecay: 0.28, thump: 85, thumpDecay: 0.16, vol: 0.95, mech: 0.07 },
  "Sniper rifle": { crack: 1, body: 1600, bodyDecay: 0.5, thump: 60, thumpDecay: 0.3, vol: 1.1, mech: 0.1 },
  Shotgun: { crack: 0.3, body: 1200, bodyDecay: 0.42, thump: 65, thumpDecay: 0.28, vol: 1.1, mech: 0.1 },
  Pistol: { crack: 0.5, body: 3000, bodyDecay: 0.12, thump: 150, thumpDecay: 0.07, vol: 0.65, mech: 0.06 },
  Revolver: { crack: 0.7, body: 1800, bodyDecay: 0.3, thump: 80, thumpDecay: 0.2, vol: 1 },
};
function gun(spec: Gun, dist: number) {
  const c = ac(); if (!c) return; const o = out(c, dist), k = fall(dist) * spec.vol;
  burst("highpass", 3500, { vol: spec.crack, decay: 0.025 }, k, undefined, o);           // crack
  burst("lowpass", spec.body, { vol: 0.9, decay: spec.bodyDecay }, k, 180, o);          // blast body
  burst("bandpass", 600, { vol: 0.5, decay: spec.bodyDecay * 0.7 }, k, 150, o);          // mid punch
  tone("sine", spec.thump, 30, { vol: 0.8, decay: spec.thumpDecay }, k, o);               // thump
  if (spec.mech && dist < 6) { tone("square", 2600, 1800, { vol: spec.mech, decay: 0.02 }, 1, master!, 0.04); burst("highpass", 5000, { vol: spec.mech, decay: 0.03 }, 1, undefined, master!, 0.05); }
}

export function shot(cls: string, dist = 0) {
  const k = fall(dist);
  switch (cls) {
    case "Melee": burst("bandpass", 1800, { vol: 0.25, decay: 0.12 }, k, 600); return;
    case "Rocket launcher": { const c = ac(); if (!c) return; const o = out(c, dist);
      burst("lowpass", 900, { vol: 0.8, decay: 0.6 }, k, 200, o); tone("sine", 80, 35, { vol: 0.6, decay: 0.3 }, k, o); burst("bandpass", 1500, { vol: 0.3, attack: 0.05, decay: 0.8 }, k, 400, o, 0.05); return; }
    case "Mag launcher": case "Thunderbolt": case "Archer": shot("Rocket launcher", dist); return;
    case "Charge rifle": gun(GUNS["Sniper rifle"]!, dist); tone("sawtooth", 200, 1800, { vol: 0.25, decay: 0.5 }, k); return;
    case "Railgun": gun(GUNS["Sniper rifle"]!, dist); tone("sawtooth", 3000, 300, { vol: 0.2, decay: 0.4 }, k); return;
    default: gun(GUNS[cls] ?? GUNS["Assault rifle"]!, dist);
  }
}
export function titanShot(cls: string, dist = 0) {
  const k = fall(dist);
  if (cls === "Titan minigun") { burst("lowpass", 1400, { vol: 0.45, decay: 0.08 }, k); tone("square", 90, 50, { vol: 0.2, decay: 0.07 }, k); }
  else if (cls === "Titan shotgun") { burst("lowpass", 900, { vol: 0.9, decay: 0.5 }, k, 150); tone("sawtooth", 80, 30, { vol: 0.35, decay: 0.35 }, k); }
  else { tone("sawtooth", 900, 200, { vol: 0.25, decay: 0.15 }, k); burst("bandpass", 2200, { vol: 0.3, decay: 0.12 }, k); }
}
export function laser() { tone("sawtooth", 1800, 120, { vol: 0.4, attack: 0.02, decay: 0.8 }); tone("sine", 3200, 600, { vol: 0.2, decay: 0.6 }); }
export function shield() { tone("sine", 200, 600, { vol: 0.25, attack: 0.05, decay: 0.5 }); }
export function phase() { tone("sine", 1200, 150, { vol: 0.3, decay: 0.35 }); burst("highpass", 3000, { vol: 0.2, decay: 0.3 }); }
export function hit(kill = false) { tone("triangle", kill ? 900 : 1600, kill ? 500 : 1500, { vol: kill ? 0.3 : 0.15, decay: kill ? 0.25 : 0.05 }); }
export function hurt() { burst("lowpass", 500, { vol: 0.35, decay: 0.15 }); }
export function explosion(dist = 0) { const k = fall(dist); burst("lowpass", 1200, { vol: 1, decay: 0.9 }, k, 80); tone("sine", 90, 30, { vol: 0.6, decay: 0.7 }, k); }
export function jump(dist = 0) { burst("bandpass", 700, { vol: 0.15, decay: 0.12 }, fall(dist), 1400); }
/** Jump-kit thruster puff for the double jump. */
export function doubleJump(dist = 0) { const k = fall(dist); burst("bandpass", 500, { vol: 0.45, attack: 0.01, decay: 0.3 }, k, 2200); tone("sawtooth", 90, 160, { vol: 0.1, decay: 0.2 }, k); }
export function dash() { burst("bandpass", 400, { vol: 0.5, attack: 0.02, decay: 0.35 }, 1, 1600); tone("sawtooth", 60, 120, { vol: 0.15, decay: 0.3 }); }
export function reload() { tone("square", 900, 900, { vol: 0.08, decay: 0.04 }); setTimeout(() => tone("square", 600, 600, { vol: 0.1, decay: 0.05 }), 180); }
export function footstep(heavy = false, dist = 0) { const k = fall(dist) * (dist > 0 ? 2.2 : 1); if (heavy) { const c = ac(); const o = c ? out(c, dist, 0.4) : undefined; tone("sine", 60, 28, { vol: 0.7, decay: 0.4 }, k, o); burst("lowpass", 260, { vol: 0.5, decay: 0.35 }, k, 60, o); tone("square", 140, 90, { vol: 0.06, decay: 0.08 }, k, o, 0.05); } else { burst("lowpass", 900, { vol: 0.1, decay: 0.06 }, k); burst("highpass", 2500, { vol: 0.04, decay: 0.03 }, k); } }
export function titanfall(dist = 0) { const k = fall(dist); burst("lowpass", 600, { vol: 1, decay: 1.4 }, k, 60); tone("sine", 60, 25, { vol: 0.8, decay: 1.1 }, k); }
export function gadget() { tone("sine", 500, 1000, { vol: 0.15, decay: 0.15 }); }
export function death() { tone("sawtooth", 300, 60, { vol: 0.3, decay: 0.6 }); }

/** Inside a titan, outside sounds go dull and distant. */
export function setCockpit(on: boolean) { const c = ac(); if (!c || !world) return; world.frequency.setTargetAtTime(on ? 800 : 20000, c.currentTime, 0.15); }
/** Charge Rifle wind-up: rising whine over the charge time. */
export function charge(seconds: number) { tone("sawtooth", 180, 1600, { vol: 0.12, attack: seconds * 0.9, decay: seconds }); tone("sine", 360, 3200, { vol: 0.08, attack: seconds * 0.9, decay: seconds }); }
export function lockBeep() { tone("square", 1400, 1400, { vol: 0.06, decay: 0.05 }); }
export function lockTone() { tone("square", 1900, 1900, { vol: 0.08, attack: 0.01, decay: 0.35 }); }
/** Incoming lock / missile warning for the targeted titan. */
export function lockWarning() { tone("sawtooth", 1100, 700, { vol: 0.14, decay: 0.18 }); tone("sawtooth", 1100, 700, { vol: 0.14, decay: 0.18 }, 1, undefined, 0.2); }
/** Headshot confirm: bright metallic ping with a crunch. */
export function headshot() { tone("triangle", 2600, 2400, { vol: 0.22, decay: 0.12 }); tone("sine", 5200, 4800, { vol: 0.1, decay: 0.2 }); burst("highpass", 4000, { vol: 0.15, decay: 0.05 }); }
/** Titan armor hit: heavy metal crack. */
export function armorCrack() { burst("bandpass", 900, { vol: 0.3, decay: 0.12 }, 1, 300); tone("square", 220, 90, { vol: 0.12, decay: 0.1 }); }
export function mantle(dist = 0) { const k = fall(dist); burst("lowpass", 700, { vol: 0.25, decay: 0.1 }, k); burst("bandpass", 1600, { vol: 0.1, decay: 0.15 }, k, 600, undefined, 0.08); }
/** Rodeo hatch ripped open. */
export function rodeoRip() { burst("bandpass", 1200, { vol: 0.5, attack: 0.02, decay: 0.4 }, 1, 300); tone("sawtooth", 400, 80, { vol: 0.25, decay: 0.4 }); }
export function rodeoClimb() { burst("lowpass", 500, { vol: 0.4, decay: 0.2 }); tone("square", 300, 260, { vol: 0.08, decay: 0.08 }, 1, undefined, 0.1); }
export function doomAlarm() { for (let i = 0; i < 3; i++) tone("square", 880, 880, { vol: 0.1, decay: 0.12 }, 1, undefined, i * 0.22); }
/** Titan OS voice: browser speech, low and robotic, with a chime first. */
export function titanVoice(text: string) {
  tone("sine", 660, 660, { vol: 0.1, decay: 0.15 }); tone("sine", 990, 990, { vol: 0.08, decay: 0.2 }, 1, undefined, 0.12);
  if (typeof window === "undefined" || !("speechSynthesis" in window) || volume <= 0) return;
  const u = new SpeechSynthesisUtterance(text); u.pitch = 0.2; u.rate = 0.95; u.volume = Math.min(1, volume * 1.3);
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
}
