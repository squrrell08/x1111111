import { describe, expect, it } from "vitest";
import { freshRecoil, kickRecoil, recoilKick, RECOIL_PATTERNS, RECOIL_SCALE, recoverRecoil } from "./recoil";
import { aimDir, createGame, resetRound, spawn, stepFighter, WEAPONS, type Input } from "./sim";

const idle: Input = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
function setup(weapon = 0) {
  const g = createGame("online"), p = g.fighters[0];
  if (!p) throw new Error("Missing player");
  g.boxes = [{ kind: "floor", min: { x: -200, y: -1, z: -200 }, max: { x: 200, y: 0, z: 200 } }];
  p.pos = { x: 0, y: 0.0001, z: 0 }; p.yaw = 0; p.pitch = 0; p.grounded = true; p.weapon = weapon;
  return { g, p };
}
describe("consistent gun recoil", () => {
  it("gives every gun a different fixed pattern and keeps the knife recoil-free", () => {
    const guns = WEAPONS.map((w, id) => w.melee ? null : RECOIL_PATTERNS[id]).filter(Boolean);
    expect(guns).toHaveLength(14);
    expect(new Set(guns.map((p) => JSON.stringify(p))).size).toBe(14);
    expect(RECOIL_PATTERNS[3]).toEqual([]);
    expect(recoilKick(0, 0).pitch).toBeCloseTo(0.7 * RECOIL_SCALE * Math.PI / 180);
    expect(recoilKick(5, 0).pitch).toBeCloseTo(4.5 * RECOIL_SCALE * Math.PI / 180);
  });
  it("repeats identical stationary bullet paths across full magazines for every gun", () => {
    for (const [id, w] of WEAPONS.entries()) {
      if (w.melee || w.rocket || w.charge) continue;
      const spray = () => {
        const { g, p } = setup(id);
        for (let n = 0; n < w.mag; n++) {
          g.time = n * (60 / w.rpm + 0.001);
          p.triggerHeld = false;
          stepFighter(g, p, { ...idle, fire: true }, 1 / 60);
        }
        return g.tracers.map((t) => t.to);
      };
      const first = spray();
      expect(first).toHaveLength(w.mag);
      expect(spray()).toEqual(first);
      expect(first[1]?.y).toBeGreaterThan(first[0]?.y ?? Infinity);
    }
  });
  it("lets mouse aim exactly counter the accumulated recoil", () => {
    const { g, p } = setup();
    stepFighter(g, p, { ...idle, fire: true }, 1 / 60);
    expect(aimDir(p).y).toBeGreaterThan(0);
    p.pitch = -p.recoil.pitch; p.yaw = -p.recoil.yaw;
    expect(aimDir(p)).toEqual({ x: -0, y: 0, z: -1 });
    g.time = 0.1;
    stepFighter(g, p, { ...idle, fire: true }, 1 / 60);
    expect(g.tracers[1]?.to.y).toBeCloseTo(1.6001);
  });
  it("does not advance on dry fire or cooldown, and restores the opening pattern after rest", () => {
    const { g, p } = setup();
    stepFighter(g, p, { ...idle, fire: true }, 0);
    stepFighter(g, p, { ...idle, fire: true }, 0);
    expect(p.recoil.shot).toBe(1);
    g.time = 0.12; p.ammo[0] = 0;
    stepFighter(g, p, { ...idle, fire: true }, 0);
    expect(p.recoil.shot).toBe(1);
    for (let n = 0; n < 120; n++) { g.time += 1 / 60; stepFighter(g, p, idle, 1 / 60); }
    expect(p.recoil).toMatchObject({ shot: 0, pitch: 0, yaw: 0 });
  });
  it("preserves sustained slow-gun sequences and recovers independently of frame rate", () => {
    const state = freshRecoil(); kickRecoil(state, 5, 0);
    recoverRecoil(state, 1.2, 1 / 60, 50);
    expect(state.shot).toBe(1);
    const recover = (hz: number) => {
      const r = freshRecoil(); kickRecoil(r, 0, 0);
      for (let n = 1; n <= hz; n++) recoverRecoil(r, n / hz, 1 / hz, 650);
      return r.pitch;
    };
    expect(recover(30)).toBeCloseTo(recover(144), 8);
  });
  it("clears recoil on weapon switch, respawn and new rounds", () => {
    const { g, p } = setup();
    kickRecoil(p.recoil, 0, 0);
    stepFighter(g, p, { ...idle, weapon: 1 }, 0);
    expect(p.recoil).toEqual(freshRecoil());
    kickRecoil(p.recoil, 1, 0); spawn(g, p);
    expect(p.recoil).toEqual(freshRecoil());
    kickRecoil(p.recoil, 1, 0); resetRound(g, "foundry");
    expect(p.recoil).toEqual(freshRecoil());
  });
});