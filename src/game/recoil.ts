// Fixed angular kicks in degrees: [horizontal, vertical]. Weapon IDs stay stable.
export type RecoilState = { shot: number; lastShot: number; yaw: number; pitch: number };
export const RECOIL_PATTERNS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0.7], [0.08, 0.85], [0.15, 1], [0.25, 1.1], [0.4, 1], [0.55, 0.9], [0.65, 0.7], [0.45, 0.55], [-0.3, 0.45], [-0.6, 0.4], [-0.7, 0.35], [-0.55, 0.3], [0.35, 0.3], [0.65, 0.3], [0.5, 0.25]],
  [[-0.05, 0.35], [-0.12, 0.4], [-0.2, 0.45], [-0.3, 0.5], [-0.4, 0.45], [-0.45, 0.35], [0.3, 0.3], [0.5, 0.25], [0.55, 0.2], [0.35, 0.2], [-0.3, 0.2], [-0.45, 0.2]],
  [[0.25, 3.2], [-0.4, 3.5], [0.55, 3.1], [-0.25, 3.6], [0.35, 3.3], [-0.5, 3.4]],
  [], // Knife has no gun recoil.
  [[0.12, 1.6], [0.3, 1.9], [-0.2, 2], [-0.35, 1.8], [0.25, 2.1], [0.4, 1.9]],
  [[-0.35, 4.5], [0.5, 4.8], [-0.2, 5]],
  [[0.08, 0.65], [0.2, 0.8], [0.35, 0.9], [0.5, 0.95], [0.65, 0.8], [0.75, 0.65], [-0.25, 0.55], [-0.55, 0.5], [-0.8, 0.4], [-0.85, 0.35], [-0.65, 0.3], [0.45, 0.3], [0.75, 0.3], [0.9, 0.25], [0.65, 0.25]],
  [[0.08, 0.8], [0.2, 1], [-0.15, 1.1], [-0.25, 0.95], [0.3, 1.15]],
  [[-0.2, 2.5], [0.4, 2.8], [-0.35, 2.6], [0.5, 2.9], [-0.25, 2.7], [0.3, 3]],
  [[0.65, 3.8]],
  [[-0.9, 8.5], [1.2, 9.5], [-1.4, 10], [1.6, 10.5], [-1.8, 11]],
  [[0.2, 5.5], [-0.3, 6], [0.25, 6.2], [-0.2, 6.4]], // Charge Rifle
  [[0.3, 2.2]], [[0.2, 4]], [[-0.25, 3]],
];
/** Global multiplier on every pattern: higher = more punishing. */
export const RECOIL_SCALE = 1.6;
export function freshRecoil(): RecoilState { return { shot: 0, lastShot: -Infinity, yaw: 0, pitch: 0 }; }
export function recoilKick(weapon: number, shot: number) {
  const pattern = RECOIL_PATTERNS[weapon];
  if (!pattern?.length) return { yaw: 0, pitch: 0 };
  // Sustain the final sideways sweep instead of restarting the initial climb.
  const index = shot < pattern.length ? shot : Math.max(0, pattern.length - 6) + (shot - pattern.length) % Math.min(6, pattern.length);
  const point = pattern[index];
  if (!point) return { yaw: 0, pitch: 0 };
  return { yaw: -point[0] * RECOIL_SCALE * Math.PI / 180, pitch: point[1] * RECOIL_SCALE * Math.PI / 180 };
}
export function kickRecoil(state: RecoilState, weapon: number, time: number, scale = 1) {
  const kick = recoilKick(weapon, state.shot);
  state.yaw += kick.yaw * scale; state.pitch += kick.pitch * scale;
  state.shot++; state.lastShot = time;
}
export function recoverRecoil(state: RecoilState, time: number, dt: number, rpm: number) {
  const start = state.lastShot + Math.max(0.35, 60 / rpm + 0.2);
  if (time <= start) return;
  state.shot = 0;
  const decay = Math.exp(-7 * Math.min(dt, time - start));
  state.yaw *= decay; state.pitch *= decay;
  if (Math.abs(state.yaw) + Math.abs(state.pitch) < 0.00001) { state.yaw = 0; state.pitch = 0; }
}