// Procedural game audio via Web Audio: no files, every effect is synthesized from noise and oscillators.
let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
let volume = 0.6;

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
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
function burst(filterType: BiquadFilterType, freq: number, env: Env, gainMul = 1, freqEnd?: number) {
  const c = ac(); if (!c || !master || !noise) return;
  const t = c.currentTime, src = c.createBufferSource(); src.buffer = noise; src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = c.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + env.decay);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(env.vol * gainMul, t + (env.attack ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t + env.decay);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + env.decay + 0.05);
}
function tone(type: OscillatorType, from: number, to: number, env: Env, gainMul = 1) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime, o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + env.decay);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(env.vol * gainMul, t + (env.attack ?? 0.003));
  g.gain.exponentialRampToValueAtTime(0.0001, t + env.decay);
  o.connect(g).connect(master); o.start(t); o.stop(t + env.decay + 0.05);
}
/** Distance falloff for world sounds. */
const fall = (dist: number) => Math.max(0.05, 1 / (1 + dist / 12));

export function shot(cls: string, dist = 0) {
  const k = fall(dist);
  switch (cls) {
    case "Melee": burst("bandpass", 1800, { vol: 0.25, decay: 0.12 }, k, 600); return;
    case "Rocket launcher": burst("lowpass", 900, { vol: 0.6, decay: 0.5 }, k, 200); tone("sawtooth", 160, 60, { vol: 0.2, decay: 0.3 }, k); return;
    case "Sniper rifle": case "Railgun": burst("lowpass", 3000, { vol: 0.9, decay: 0.45 }, k, 300); tone("square", 220, 50, { vol: 0.25, decay: 0.25 }, k);
      if (cls === "Railgun") tone("sine", 2400, 400, { vol: 0.15, decay: 0.35 }, k); return;
    case "Shotgun": burst("lowpass", 1600, { vol: 0.85, decay: 0.35 }, k, 250); tone("square", 120, 45, { vol: 0.25, decay: 0.2 }, k); return;
    case "Pistol": case "Revolver": burst("highpass", 1200, { vol: 0.5, decay: 0.14 }, k); tone("square", 300, 90, { vol: 0.15, decay: 0.1 }, k); return;
    case "SMG": burst("highpass", 1500, { vol: 0.4, decay: 0.08 }, k); return;
    default: burst("bandpass", 1100, { vol: 0.55, decay: 0.12 }, k); tone("square", 180, 70, { vol: 0.15, decay: 0.08 }, k);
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
export function jump() { burst("bandpass", 700, { vol: 0.15, decay: 0.12 }, 1, 1400); }
export function dash() { burst("bandpass", 400, { vol: 0.5, attack: 0.02, decay: 0.35 }, 1, 1600); tone("sawtooth", 60, 120, { vol: 0.15, decay: 0.3 }); }
export function reload() { tone("square", 900, 900, { vol: 0.08, decay: 0.04 }); setTimeout(() => tone("square", 600, 600, { vol: 0.1, decay: 0.05 }), 180); }
export function footstep(heavy = false) { if (heavy) { tone("sine", 70, 35, { vol: 0.45, decay: 0.25 }); burst("lowpass", 300, { vol: 0.3, decay: 0.2 }); } else burst("lowpass", 900, { vol: 0.08, decay: 0.06 }); }
export function titanfall(dist = 0) { const k = fall(dist); burst("lowpass", 600, { vol: 1, decay: 1.4 }, k, 60); tone("sine", 60, 25, { vol: 0.8, decay: 1.1 }, k); }
export function gadget() { tone("sine", 500, 1000, { vol: 0.15, decay: 0.15 }); }
export function death() { tone("sawtooth", 300, 60, { vol: 0.3, decay: 0.6 }); }
