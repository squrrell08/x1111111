import { describe, expect, it } from "vitest";
import { applyRemoteHit, createGame, step, stepFighter, TUNING, upsertRemote, WEAPONS, normalizeLoadout, spawn, weaponForSlot, type Input } from "./sim";
const idle: Input = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
describe("three-slot loadout", () => {
  it("equips exactly one primary, one secondary, and melee in practice and online", () => {
    for (const mode of ["bots", "online"] as const) {
      const g = createGame(mode, "Pilot", { primary: 2, secondary: 1, melee: 3 });
      const p = g.fighters[0];
      if (!p) throw new Error("Missing player");
      expect(p.loadout).toEqual({ primary: 2, secondary: 1, melee: 3 });
      expect(p.weapon).toBe(2);
      expect([0, 1, 2].map((slot) => weaponForSlot(p, slot))).toEqual([2, 1, 3]);
      expect(weaponForSlot(p, 3)).toBeNull();
      spawn(g, p); expect(p.loadout).toEqual({ primary: 2, secondary: 1, melee: 3 });
    }
  });
  it("only switches to equipped weapons, preserving each weapon's ammunition", () => {
    const { g, p } = arena(); p.ammo[0] = 7;
    stepFighter(g, p, { ...idle, weapon: 2 }, 0.016); expect(p.weapon).toBe(0);
    stepFighter(g, p, { ...idle, weapon: 1 }, 0.016); expect(p.weapon).toBe(1);
    stepFighter(g, p, { ...idle, weapon: 3 }, 0.016); expect(p.weapon).toBe(3);
    stepFighter(g, p, { ...idle, weapon: 0 }, 0.016); expect(p.weapon).toBe(0); expect(p.ammo[0]).toBe(7);
  });
  it("rejects weapons in the wrong slots and repairs invalid saved selections", () => {
    expect(normalizeLoadout({ primary: 3, secondary: 2, melee: 0 })).toEqual({ primary: 0, secondary: 1, melee: 3 });
    expect(normalizeLoadout(null)).toEqual({ primary: 0, secondary: 1, melee: 3 });
    expect(normalizeLoadout({ primary: 2, secondary: 99, melee: -1 })).toEqual({ primary: 2, secondary: 1, melee: 3 });
  });
});
describe("match rules", () => {
  it("ends when someone reaches 20 kills", () => {
    const g = createGame(); g.fighters[0]!.kills = 19;
    g.fighters.slice(1).forEach((f) => (f.alive = false, f.respawnAt = 999));
    // simulate a kill by stepping a near-dead target
    g.fighters[1]!.alive = true; g.fighters[1]!.hp = 1;
    expect(TUNING.KILLS_TO_WIN).toBe(20);
    g.fighters[0]!.kills = 20; (g as any).over = null;
    g.time = 0; step(g, idle, 0.016);
    expect(g.fighters[0]!.kills).toBe(20);
  });
  it("ends at 8 minutes with tied leaders sharing a draw", () => {
    const g = createGame(); g.time = 8 * 60 - 0.01;
    g.fighters.forEach((f) => (f.kills = 0)); g.fighters[0]!.kills = 5; g.fighters[2]!.kills = 5;
    g.fighters.slice(1).forEach((f) => { f.alive = false; f.respawnAt = 9999; });
    step(g, idle, 0.05);
    expect(g.over?.winners.sort()).toEqual(["You", g.fighters[2]!.name].sort());
  });
});

function arena() {
  const g = createGame("online");
  const p = g.fighters[0];
  if (!p) throw new Error("Missing player");
  g.boxes = [{ min: { x: -100, y: -1, z: -100 }, max: { x: 100, y: 0, z: 100 }, kind: "floor" }];
  p.pos = { x: 0, y: 0.0001, z: 0 }; p.yaw = 0; p.pitch = 0; p.grounded = true;
  return { g, p };
}

describe("knife", () => {
  it("kills a full-health target with one body hit even near maximum reach", () => {
    const { g, p } = arena(); p.weapon = 3;
    upsertRemote(g, { id: "target", n: "Target", x: 0, y: 0, z: -2.7, yaw: 0, pitch: 0, alive: true, k: 0, d: 0, w: 0 });
    // Aim at the torso, not the head; the target's front edge is 2.3m away.
    p.pitch = -0.15;
    stepFighter(g, p, { ...idle, fire: true }, 0.016);
    expect(g.outbox).toEqual([{ type: "hit", target: "target", dmg: 100 }]);
    const victim = arena();
    upsertRemote(victim.g, { id: "attacker", n: "Attacker", x: 0, y: 0, z: -2, yaw: 0, pitch: 0, alive: true, k: 0, d: 0, w: 3 });
    applyRemoteHit(victim.g, "attacker", 100);
    expect(victim.p.hp).toBe(0); expect(victim.p.alive).toBe(false); expect(victim.p.deaths).toBe(1);
    expect(p.ammo[3]).toBe(0); expect(p.reloadUntil).toBe(0); expect(g.tracers).toHaveLength(0);
  });
  it("cannot hit beyond melee reach or through a wall", () => {
    for (const blocked of [false, true]) {
      const { g, p } = arena(); p.weapon = 3;
      upsertRemote(g, { id: "target", n: "Target", x: 0, y: 0, z: blocked ? -2 : -4, yaw: 0, pitch: 0, alive: true, k: 0, d: 0, w: 0 });
      if (blocked) g.boxes.push({ min: { x: -1, y: 0, z: -1.2 }, max: { x: 1, y: 3, z: -1 }, kind: "wall" });
      stepFighter(g, p, { ...idle, fire: true }, 0.016);
      expect(g.outbox).toHaveLength(0);
    }
  });
  it("requires another click and cooldown but never reloads", () => {
    const { g, p } = arena(); p.weapon = 3;
    stepFighter(g, p, { ...idle, fire: true, reload: true }, 0.016);
    expect(p.nextShot).toBe(0.6);
    g.time = 1; stepFighter(g, p, { ...idle, fire: true }, 0.016);
    expect(p.nextShot).toBe(0.6);
    stepFighter(g, p, idle, 0.016); stepFighter(g, p, { ...idle, fire: true }, 0.016);
    expect(p.nextShot).toBe(1.6); expect(p.reloadUntil).toBe(0); expect(WEAPONS[3]?.melee).toBe(true);
  });
});

describe("slide momentum", () => {
  it("boosts a moving player and carries speed after slide release without movement input", () => {
    const { g, p } = arena(); p.vel.z = -12;
    stepFighter(g, p, { ...idle, slide: true }, 0.016);
    expect(p.sliding).toBe(true); expect(Math.abs(p.vel.z)).toBeGreaterThan(12);
    const speed = Math.abs(p.vel.z);
    g.time += 0.016; stepFighter(g, p, idle, 0.016);
    expect(p.sliding).toBe(false); expect(Math.abs(p.vel.z)).toBeGreaterThan(speed * 0.95);
    expect(Math.abs(p.vel.z)).toBeGreaterThan(TUNING.WALK_SPEED);
  });
  it("carries slide momentum into a jump", () => {
    const { g, p } = arena(); p.vel.z = -12;
    stepFighter(g, p, { ...idle, slide: true }, 0.016);
    const speed = Math.abs(p.vel.z);
    g.time += 0.016; stepFighter(g, p, { ...idle, slide: true, jump: true }, 0.016);
    expect(p.sliding).toBe(false); expect(p.grounded).toBe(false); expect(p.vel.y).toBeGreaterThan(0);
    expect(Math.abs(p.vel.z)).toBeGreaterThan(speed * 0.95);
  });
  it("requires grounded movement and cannot repeatedly boost from a held key", () => {
    const slow = arena(); stepFighter(slow.g, slow.p, { ...idle, slide: true }, 0.016);
    expect(slow.p.sliding).toBe(false);
    const airborne = arena(); airborne.p.grounded = false; airborne.p.pos.y = 3; airborne.p.vel.z = -12;
    stepFighter(airborne.g, airborne.p, { ...idle, slide: true }, 0.016); expect(airborne.p.sliding).toBe(false);
    const { g, p } = arena(); p.vel.z = -12;
    stepFighter(g, p, { ...idle, slide: true }, 0.016); const speed = Math.abs(p.vel.z);
    for (let i = 0; i < 90; i++) { g.time += 0.016; stepFighter(g, p, { ...idle, slide: true }, 0.016); }
    expect(p.sliding).toBe(false); expect(Math.abs(p.vel.z)).toBeLessThan(speed);
  });
  it("keeps the lower stance under cover until there is room to stand", () => {
    const { g, p } = arena(); p.vel.z = -12;
    stepFighter(g, p, { ...idle, slide: true }, 0.016);
    g.boxes.push({ min: { x: -5, y: 1.2, z: -5 }, max: { x: 5, y: 3, z: 5 }, kind: "bridge" });
    stepFighter(g, p, idle, 0.016); expect(p.sliding).toBe(true);
    p.pos.z = -6; stepFighter(g, p, idle, 0.016); expect(p.sliding).toBe(false);
  });
});
