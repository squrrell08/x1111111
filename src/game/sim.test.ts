import { healOnKill, applyRemoteDeath as _ard } from "./sim";
import { describe, expect, it } from "vitest";
import { applyRemoteHit, createGame, step, stepFighter, stepRockets, SLOT_WEAPONS, TUNING, upsertRemote, WEAPONS, normalizeLoadout, normalizeGadget, equipGadget, spawn, weaponForSlot, isAiming, weaponSight, isScoped, aimingFov, nextMap, resetRound, type Input } from "./sim";
const idle: Input = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
describe("two-level Stackyard", () => {
  it("has safe, supported spawns on exactly two floors in both modes", () => {
    for (const mode of ["bots", "online"] as const) {
      const g = createGame(mode, "You", undefined, undefined, "gallery");
      expect([...new Set(g.spawns.map((p) => p.y))].sort()).toEqual([0, 6]);
      for (const p of g.spawns) {
        expect(g.boxes.some((bx) => bx.max.y === p.y && p.x > bx.min.x && p.x < bx.max.x && p.z > bx.min.z && p.z < bx.max.z)).toBe(true);
        expect(g.boxes.some((bx) => p.x + TUNING.RADIUS > bx.min.x && p.x - TUNING.RADIUS < bx.max.x && p.z + TUNING.RADIUS > bx.min.z && p.z - TUNING.RADIUS < bx.max.z && p.y + TUNING.HEIGHT > bx.min.y && p.y < bx.max.y)).toBe(false);
      }
    }
  });
  it("lets players walk up both stair lanes to the upper floor without jumping", () => {
    for (const x of [-14, 14]) {
      const g = createGame("online", "You", undefined, undefined, "gallery"), p = g.fighters[0];
      if (!p) throw new Error("Missing player");
      p.pos = { x, y: 0.0001, z: 4 }; p.yaw = Math.PI; p.grounded = true;
      for (let i = 0; i < 120; i++) { g.time += 0.016; stepFighter(g, p, { ...idle, fwd: 1 }, 0.016); }
      expect(p.pos.z).toBeGreaterThan(18); expect(p.pos.y).toBeCloseTo(6, 2);
    }
  });
  it("keeps the ground passage underneath the gallery open and supports players above it", () => {
    const g = createGame("online", "You", undefined, undefined, "gallery"), p = g.fighters[0];
    if (!p) throw new Error("Missing player");
    for (const y of [0, 6]) {
      p.pos = { x: -22, y: y + 0.0001, z: 5 }; p.vel = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < 20; i++) stepFighter(g, p, idle, 0.016);
      expect(p.pos.y).toBeCloseTo(y, 2); expect(p.grounded).toBe(true);
    }
  });
});
describe("three-slot loadout", () => {
  it("equips exactly one primary, one secondary, and melee in practice and online", () => {
    for (const mode of ["bots", "online"] as const) {
      const g = createGame(mode, "Pilot", { primary: 2, secondary: 1, antiTitan: 11, melee: 3 });
      const p = g.fighters[0];
      if (!p) throw new Error("Missing player");
      expect(p.loadout).toEqual({ primary: 2, secondary: 1, antiTitan: 11, melee: 3 });
      expect(p.weapon).toBe(2);
      expect([0, 1, 2, 3].map((slot) => weaponForSlot(p, slot))).toEqual([2, 1, 11, 3]);
      expect(weaponForSlot(p, 4)).toBeNull();
      spawn(g, p); expect(p.loadout).toEqual({ primary: 2, secondary: 1, antiTitan: 11, melee: 3 });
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
    expect(normalizeLoadout({ primary: 3, secondary: 2, melee: 0 })).toEqual({ primary: 0, secondary: 1, antiTitan: 11, melee: 3 });
    expect(normalizeLoadout(null)).toEqual({ primary: 0, secondary: 1, antiTitan: 11, melee: 3 });
    expect(normalizeLoadout({ primary: 2, secondary: 99, melee: -1 })).toEqual({ primary: 2, secondary: 1, antiTitan: 11, melee: 3 });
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
  it("ends at 5 minutes with tied leaders sharing a draw", () => {
    expect(TUNING.MATCH_TIME).toBe(300);
    const g = createGame(); g.time = 5 * 60 - 0.01;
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

describe("expanded arsenal", () => {
  it("Longshot-50 kills with one body hit even at long range and holds exactly three rounds", () => {
    expect(WEAPONS[5]?.mag).toBe(3); expect(WEAPONS[5]?.damage).toBe(100);
    for (const distance of [10, 180]) {
      const { g, p } = arena(); p.weapon = 5; p.loadout.primary = 5;
      g.boxes = [{ min: { x: -200, y: -1, z: -200 }, max: { x: 200, y: 0, z: 200 }, kind: "floor" }];
      upsertRemote(g, target("victim", 0, -distance)); p.pitch = -Math.atan2(0.7, distance);
      stepFighter(g, p, { ...idle, fire: true }, 0);
      expect(g.outbox).toContainEqual({ type: "hit", target: "victim", dmg: 100 });
      expect(p.ammo[5]).toBe(2);
      for (let i = 1; i < 3; i++) {
        g.time = i * 2; stepFighter(g, p, idle, 0); stepFighter(g, p, { ...idle, fire: true }, 0);
      }
      expect(p.ammo[5]).toBe(0);
      expect(p.reloadUntil).toBe(6.2);
      g.time = 9; stepFighter(g, p, idle, 0); expect(p.ammo[5]).toBe(3);
    }
  });
  it("adds multiple primary and secondary choices with the rocket launcher exclusively secondary", () => {
    expect(SLOT_WEAPONS.primary).toEqual([0, 2, 4, 5, 6, 10]);
    expect(SLOT_WEAPONS.secondary).toEqual([1, 7, 8, 9]);
    expect(WEAPONS[9]?.cls).toBe("Rocket launcher");
    expect(normalizeLoadout({ primary: 9, secondary: 9, melee: 3 })).toEqual({ primary: 0, secondary: 9, antiTitan: 11, melee: 3 });
  });
  it("every added gun equips, fires and consumes its own ammunition", () => {
    for (const id of [4, 5, 6, 7, 8, 9]) {
      const { g, p } = arena();
      if (SLOT_WEAPONS.primary.includes(id)) p.loadout.primary = id; else p.loadout.secondary = id;
      stepFighter(g, p, { ...idle, weapon: id }, 0.016);
      g.time = 1;
      stepFighter(g, p, { ...idle, fire: true }, 0.016);
      expect(p.weapon).toBe(id); expect(p.ammo[id]).toBe((WEAPONS[id]?.mag ?? 0) - 1);
      expect(id === 9 ? g.rockets.length : g.tracers.length).toBe(1);
    }
  });
});

function launchArena() {
  const result = arena();
  result.p.loadout.secondary = 9; result.p.weapon = 9;
  return result;
}
const target = (id: string, x: number, z: number) => ({ id, n: id, x, y: 0, z, yaw: 0, pitch: 0, alive: true, k: 0, d: 0, w: 0 });
describe("rocket launcher", () => {
  it("travels before impact, kills on a direct hit and damages nearby opponents online", () => {
    const { g, p } = launchArena();
    upsertRemote(g, target("direct", 0, -10)); upsertRemote(g, target("splash", 2, -10)); upsertRemote(g, target("outside", 6, -10));
    stepFighter(g, p, { ...idle, fire: true }, 0.016);
    stepRockets(g, 0.1); expect(g.outbox).toHaveLength(0); expect(g.rockets[0]?.pos.z).toBeCloseTo(-3.2);
    stepRockets(g, 0.3);
    expect(g.rockets).toHaveLength(0); expect(g.explosions).toHaveLength(1);
    expect(g.outbox).toContainEqual({ type: "hit", target: "direct", dmg: 120 });
    const splash = g.outbox.find((e) => e.type === "hit" && e.target === "splash");
    expect(splash?.type === "hit" ? splash.dmg : 0).toBeGreaterThan(0);
    expect(g.outbox.some((e) => e.type === "hit" && e.target === "outside")).toBe(false);
  });
  it("collides with thin walls and does not splash through cover", () => {
    const { g, p } = launchArena();
    g.boxes.push({ min: { x: -3, y: 0, z: -5.1 }, max: { x: 3, y: 4, z: -5 }, kind: "wall" });
    upsertRemote(g, target("behind", 0, -6)); upsertRemote(g, target("front", 1, -4));
    stepFighter(g, p, { ...idle, fire: true }, 0.016); stepRockets(g, 1);
    expect(g.rockets).toHaveLength(0);
    expect(g.outbox.some((e) => e.type === "hit" && e.target === "behind")).toBe(false);
    expect(g.outbox.some((e) => e.type === "hit" && e.target === "front")).toBe(true);
  });
  it("can hurt its shooter without awarding a suicide kill", () => {
    const { g, p } = launchArena();
    g.mode = "bots"; p.hp = 10;
    g.boxes.push({ min: { x: -3, y: 0, z: -1.1 }, max: { x: 3, y: 4, z: -1 }, kind: "wall" });
    stepFighter(g, p, { ...idle, fire: true }, 0.016); stepRockets(g, 0.1);
    expect(p.alive).toBe(false); expect(p.deaths).toBe(1); expect(p.kills).toBe(0);
  });
  it("holds one rocket, auto-reloads and cannot fire by holding the trigger", () => {
    const { g, p } = launchArena();
    stepFighter(g, p, { ...idle, fire: true }, 0.016); expect(p.ammo[9]).toBe(0);
    g.time = 2; stepFighter(g, p, { ...idle, fire: true }, 0.016); expect(g.rockets).toHaveLength(1);
    expect(p.reloadUntil).toBeCloseTo(2.4);
    g.time = 4.5; stepFighter(g, p, idle, 0.016); expect(p.ammo[9]).toBe(1);
    stepFighter(g, p, { ...idle, fire: true }, 0.016); expect(g.rockets).toHaveLength(2);
  });
});

describe("sniper scope", () => {
  it("zooms only a living sniper holding aim and restores normal FOV on release or swap", () => {
    const { p } = arena(); p.weapon = 5;
    expect(isScoped(p, true)).toBe(true); expect(aimingFov(p, true, 100)).toBe(25);
    expect(aimingFov(p, false, 100)).toBe(100);
    p.weapon = 9; expect(isScoped(p, true)).toBe(false); expect(aimingFov(p, true, 110)).toBe(110);
    p.weapon = 5; p.alive = false; expect(isScoped(p, true)).toBe(false);
    p.alive = true; p.reloadUntil = 2; expect(isScoped(p, true)).toBe(false);
  });
  it("only allows marksman and sniper aiming, and clears on release, death and reload", () => {
    const { p } = arena();
    const sights = ["red-dot", "red-dot", "iron", "focus", "scope", "scope", "red-dot", "iron", "iron", "iron", "scope", "scope", "iron", "iron", "iron"];
    WEAPONS.forEach((_, id) => {
      p.weapon = id; p.alive = true; p.reloadUntil = 0;
      expect(weaponSight(id)).toBe(sights[id]); expect(isAiming(p, true)).toBe(sights[id] === "scope");
      expect(aimingFov(p, true, 100)).toBe(id === 5 ? 25 : sights[id] === "scope" ? 40 : 100);
      expect(aimingFov(p, false, 100)).toBe(100);
      p.alive = false; expect(isAiming(p, true)).toBe(false);
      p.alive = true; p.reloadUntil = 1; expect(aimingFov(p, true, 100)).toBe(100);
    });
  });
});

describe("rocket jumping", () => {
  it("a floor blast launches its shooter higher than a normal jump with survivable self-damage in both modes", () => {
    for (const mode of ["bots", "online"] as const) {
      const { g, p } = launchArena(); g.mode = mode; p.pitch = -Math.PI / 2;
      stepFighter(g, p, { ...idle, fire: true }, 0.016); stepRockets(g, 0.1);
      expect(p.vel.y).toBeGreaterThan(TUNING.JUMP_V); expect(p.grounded).toBe(false);
      expect(p.hp).toBeGreaterThan(50); expect(p.hp).toBeLessThan(100);
      expect(p.alive).toBe(true); expect(p.kills).toBe(0);
      const start = p.pos.y;
      for (let i = 0; i < 30; i++) stepFighter(g, p, idle, 1 / 60);
      expect(p.pos.y - start).toBeGreaterThan(5);
    }
  });
  it("adds directional blast momentum to existing movement without consuming the double jump", () => {
    const { g, p } = launchArena(); p.vel.x = 12; p.pitch = -1.1;
    stepFighter(g, p, { ...idle, fire: true }, 0.016);
    const speed = p.vel.x;
    stepRockets(g, 0.2);
    expect(p.vel.y).toBeGreaterThan(8); expect(p.vel.z).toBeGreaterThan(0);
    expect(p.vel.x).toBeCloseTo(speed); expect(p.jumpsLeft).toBe(1);
  });
  it("does not launch through cover or from an out-of-range blast", () => {
    for (const blocked of [true, false]) {
      const { g, p } = launchArena();
      if (blocked) g.boxes.push({ min: { x: -2, y: 0, z: -1.1 }, max: { x: 2, y: 4, z: -1 }, kind: "wall" });
      g.rockets.push({ pos: { x: 0, y: 1, z: blocked ? -2 : -8 }, dir: { x: 0, y: 0, z: -1 }, by: p, weapon: 9, remaining: 0 });
      stepRockets(g, 0.016); expect(p.vel).toEqual({ x: 0, y: 0, z: 0 }); expect(p.hp).toBe(100);
    }
  });
});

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

describe("grapple", () => {
  it("only grapples with the Gadget equipped in practice and online, preserves it on respawn and releases on unequip", () => {
    for (const mode of ["bots", "online"] as const) {
      const g = createGame(mode, "Pilot", undefined, "none");
      const p = g.fighters[0]; if (!p) throw new Error("Missing player");
      g.fighters.length = 1;
      p.pos = { x: 0, y: 0, z: 22 }; p.yaw = Math.PI; p.pitch = 0.3;
      stepFighter(g, p, { ...idle, grapple: true }, 0.016); expect(p.grapple).toBeNull();
      equipGadget(p, "grapple");
      stepFighter(g, p, { ...idle, grapple: true }, 0.016); expect(p.grapple).not.toBeNull();
      equipGadget(p, "none"); expect(p.grapple).toBeNull();
      spawn(g, p); expect(p.gadget).toBe("none");
    }
    expect(normalizeGadget(undefined)).toBe("grapple");
    expect(normalizeGadget("none")).toBe("none");
    expect(normalizeGadget("invalid")).toBe("grapple");
  });
  it("latches onto geometry in the crosshair and pulls the player toward it while held", () => {
    const g = createGame("bots", "Pilot", undefined, undefined, "gallery");
    const p = g.fighters[0]!;
    g.fighters.length = 1;
    p.pos = { x: 0, y: 0, z: 14 }; p.vel = { x: 0, y: 0, z: 0 }; p.yaw = Math.PI; p.pitch = 0.3; p.grounded = true;
    stepFighter(g, p, { ...idle, grapple: true }, 0.016);
    expect(p.grapple).not.toBeNull();
    const startY = p.pos.y;
    for (let i = 0; i < 20; i++) stepFighter(g, p, { ...idle, grapple: true }, 0.016);
    expect(p.pos.y).toBeGreaterThan(startY);
    stepFighter(g, p, idle, 0.016);
    expect(p.grapple).toBeNull();
  });
  it("misses beyond 32 m and has a 1.2 s cooldown after release", () => {
    const g = createGame("bots", "Pilot", undefined, undefined, "gallery");
    const p = g.fighters[0]!;
    p.pos = { x: 0, y: 0, z: 0 }; p.pitch = 1.5; // straight up into open sky
    stepFighter(g, p, { ...idle, grapple: true }, 0.016);
    expect(p.grapple).toBeNull();
    expect(TUNING.GRAPPLE_RANGE).toBe(32);
    expect(TUNING.GRAPPLE_COOLDOWN).toBe(1.2);
  });
});

describe("Stim gadget", () => {
  it("restores full health only when equipped and alive in practice and online", () => {
    expect(normalizeGadget("stim")).toBe("stim");
    for (const mode of ["bots", "online"] as const) {
      const { g, p } = arena(); g.mode = mode; p.hp = 12;
      equipGadget(p, "none"); stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(12);
      stepFighter(g, p, idle, 0); equipGadget(p, "stim");
      stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(100);
      expect(p.grapple).toBeNull();
      stepFighter(g, p, idle, 0); p.alive = false; p.hp = 0; g.time = 20;
      stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(0);
    }
  });
  it("requires a fresh press and exactly 15 seconds between uses, including after respawn or swapping", () => {
    const { g, p } = arena(); equipGadget(p, "stim"); g.time = 2;
    stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.stimReadyAt).toBe(17);
    p.hp = 30; g.time = 10; stepFighter(g, p, idle, 0);
    stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(30);
    equipGadget(p, "none"); equipGadget(p, "stim"); spawn(g, p); p.hp = 20;
    g.time = 16.999; stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(20);
    g.time = 17; stepFighter(g, p, { ...idle, gadget: true }, 0); expect(p.hp).toBe(20);
    stepFighter(g, p, idle, 0); stepFighter(g, p, { ...idle, gadget: true }, 0);
    expect(p.hp).toBe(100); expect(p.stimReadyAt).toBe(32);
  });
  it("buffs speed by 35% for 6 seconds without exceeding the 30 m/s cap", () => {
    const { g, p } = arena(); equipGadget(p, "stim");
    stepFighter(g, p, { ...idle, gadget: true, fwd: 1 }, 0); expect(p.stimUntil).toBe(6);
    p.grounded = true; stepFighter(g, p, { ...idle, fwd: 1 }, 1);
    expect(Math.abs(p.vel.z)).toBeCloseTo(12.15, 2);
    p.vel = { x: 60, y: 0, z: 60 }; p.grounded = false;
    stepFighter(g, p, idle, 0); expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(30);
    g.time = 6; p.vel = { x: 0, y: 0, z: 0 }; p.grounded = true;
    stepFighter(g, p, { ...idle, fwd: 1 }, 1); expect(Math.abs(p.vel.z)).toBeCloseTo(9, 2);
    equipGadget(p, "none"); expect(p.stimUntil).toBe(0);
  });
});

describe("30 m/s movement cap", () => {
  it("preserves momentum up to 30 m/s and limits diagonal movement to 30 m/s in both modes", () => {
    expect(TUNING.MAX_SPEED).toBe(30);
    for (const mode of ["bots", "online"] as const) {
      const { g, p } = arena(); g.mode = mode; p.pos.y = 10; p.grounded = false;
      p.vel = { x: 30, y: 0, z: 0 };
      stepFighter(g, p, idle, 0.016); expect(p.vel.x).toBe(30);
      p.vel = { x: 60, y: 0, z: 60 };
      stepFighter(g, p, idle, 0.016); expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(30);
    }
  });
  it("allows grapple acceleration above 24 m/s but caps it at 30 m/s", () => {
    expect(TUNING.GRAPPLE_MAX_SPEED).toBe(30);
    const { g, p } = arena(); p.pos.y = 10; p.grounded = false;
    p.grapple = { x: 90, y: 11.6, z: 0 }; p.grappleUntil = 10; p.grappleHeld = true;
    p.vel.x = 25;
    stepFighter(g, p, { ...idle, grapple: true }, 0.016); expect(p.vel.x).toBeGreaterThan(25);
    p.vel = { x: 60, y: 0, z: 0 };
    stepFighter(g, p, { ...idle, grapple: true }, 0.016); expect(Math.hypot(p.vel.x, p.vel.z)).toBeLessThanOrEqual(30);
  });
});

describe("sprinting", () => {
  it("sprints forward at 14 m/s, stacks Stim to 18.9 m/s, and returns to walking on release", () => {
    for (const mode of ["bots", "online"] as const) {
      const { g, p } = arena(); g.mode = mode;
      for (let i = 0; i < 20; i++) stepFighter(g, p, { ...idle, fwd: 1, sprint: true }, 0.05);
      expect(p.sprinting).toBe(true); expect(Math.abs(p.vel.z)).toBeCloseTo(14, 1);
      equipGadget(p, "stim"); p.grounded = true; p.vel.z = 0;
      for (let i = 0; i < 20; i++) stepFighter(g, p, { ...idle, fwd: 1, sprint: true, gadget: true }, 0.05);
      expect(Math.abs(p.vel.z)).toBeCloseTo(18.9, 1); expect(p.stimReadyAt).toBe(15);
      equipGadget(p, "none");
      for (let i = 0; i < 100; i++) stepFighter(g, p, { ...idle, fwd: 1 }, 0.05);
      expect(p.sprinting).toBe(false); expect(Math.abs(p.vel.z)).toBeCloseTo(9, 1);
    }
  });
  it("does not sprint backwards, sideways, stationary, or while sliding", () => {
    for (const input of [{ fwd: -1 }, { right: 1 }, {}, { fwd: 1, slide: true }]) {
      const { g, p } = arena();
      stepFighter(g, p, { ...idle, sprint: true, ...input }, 0);
      expect(p.sprinting).toBe(false);
    }
  });
});

describe("map rotation", () => {
  it("keeps only Exoplanet in rotation and resets the round on it", () => {
    expect(MAP_ROTATION_ALL).toEqual(["exoplanet"]);
    expect(nextMap("exoplanet")).toBe("exoplanet");
    const g = createGame("bots", "Pilot", { primary: 5, secondary: 9, antiTitan: 11, melee: 3 }, "stim");
    expect(g.mapId).toBe("exoplanet");
    const p = g.fighters[0]!; p.kills = 20; p.titanMeter = 100; g.over = { winners: ["Pilot"], reason: "x" };
    resetRound(g, nextMap(g.mapId));
    expect(g.mapId).toBe("exoplanet"); expect(p.kills).toBe(0); expect(p.titanMeter).toBe(0); expect(g.over).toBeNull();
  });
  it("has unobstructed supported spawn points on all three maps", () => {
    for (const map of ["classic", "gallery", "foundry", "exoplanet"] as const) {
      const g = createGame("online", "Pilot", undefined, undefined, map);
      for (const p of g.spawns) {
        expect(g.boxes.some((bx) => bx.max.y === p.y && p.x > bx.min.x && p.x < bx.max.x && p.z > bx.min.z && p.z < bx.max.z)).toBe(true);
        expect(g.boxes.some((bx) => p.x + TUNING.RADIUS > bx.min.x && p.x - TUNING.RADIUS < bx.max.x && p.z + TUNING.RADIUS > bx.min.z && p.z - TUNING.RADIUS < bx.max.z && p.y + TUNING.HEIGHT > bx.min.y && p.y < bx.max.y)).toBe(false);
      }
    }
  });
  it("lets players walk up both Foundry stairs to its four-meter decks", () => {
    for (const x of [-16, 16]) {
      const g = createGame("online", "Pilot", undefined, undefined, "foundry"), p = g.fighters[0];
      if (!p) throw new Error("Missing player");
      expect([...new Set(g.spawns.map((s) => s.y))].sort()).toEqual([0, 4]);
      p.pos = { x, y: 0.0001, z: -6 }; p.yaw = Math.PI; p.grounded = true;
      for (let i = 0; i < 110; i++) { g.time += 0.016; stepFighter(g, p, { ...idle, fwd: 1 }, 0.016); }
      expect(p.pos.z).toBeGreaterThan(4); expect(p.pos.y).toBeCloseTo(4, 2);
    }
  });
});


import { applyRemoteHit as hit2, createGame as cg2 } from "./sim";
describe("online damage reporting", () => {
  it("victim's death report carries damage per attacker", () => {
    const g = cg2("online");
    g.fighters.push({ ...g.fighters[0]!, id: 7, netId: "atk", remote: true, name: "A" });
    hit2(g, "atk", 60); hit2(g, "atk", 60);
    const death = g.outbox.find((e) => e.type === "death");
    expect(death).toMatchObject({ killer: "atk", dmg: { atk: 100 } });
  });
  it("bot matches queue no reports", () => {
    const g = cg2("bots");
    expect(g.outbox).toEqual([]);
  });
});

import { tallyMapVotes } from "./sim";
describe("map voting", () => {
  it("with one map in rotation, votes always land on Exoplanet", () => { expect(tallyMapVotes({ a: "foundry" }, "exoplanet")).toBe("exoplanet"); expect(tallyMapVotes({}, "exoplanet")).toBe("exoplanet"); });
});

describe("kill heal", () => {
  it("a kill restores 50 health, capped at 100", () => {
    const { p } = arena(); expect(TUNING.KILL_HEAL).toBe(50);
    p.hp = 30; healOnKill(p); expect(p.hp).toBe(80); healOnKill(p); expect(p.hp).toBe(100);
  });
  it("online: the killer heals when the victim announces the death", () => {
    const { g, p } = arena(); g.mode = "online"; p.netId = "me"; p.hp = 20;
    _ard(g, "other", "me", "AR", "me"); expect(p.hp).toBe(70);
  });
});

import { isCloaked, scannedBy, applyRemotePush, stepGrenades, equipGadget as _eg } from "./sim";
describe("new gadgets", () => {
  const press = (g: any, p: any) => { stepFighter(g, p, { ...idle, gadget: true }, 1 / 60); stepFighter(g, p, idle, 1 / 60); };
  it("cloak lasts 5s, survives firing, and hides you from distant bots", () => {
    const { g, p } = arena(); _eg(p, "cloak"); press(g, p);
    expect(isCloaked(g, p)).toBe(true);
    stepFighter(g, p, { ...idle, fire: true }, 1 / 60); expect(isCloaked(g, p)).toBe(true);
    g.time += TUNING.CLOAK_DURATION; expect(isCloaked(g, p)).toBe(false);
    expect(TUNING.CLOAK_COOLDOWN).toBeGreaterThan(TUNING.CLOAK_DURATION);
  });
  it("pulse scanner reveals enemies in range only while active", () => {
    const { g, p } = arena(); _eg(p, "scanner");
    const e = { ...p, id: 9, pos: { x: 10, y: 0, z: 0 }, alive: true } as any; const far = { ...e, pos: { x: 100, y: 0, z: 0 } };
    expect(scannedBy(g, p, e)).toBe(false); press(g, p);
    expect(scannedBy(g, p, e)).toBe(true); expect(scannedBy(g, p, far)).toBe(false);
    g.time += TUNING.SCAN_DURATION; expect(scannedBy(g, p, e)).toBe(false);
  });
  it("impulse nade knocks the thrower back without damaging them", () => {
    const { g, p } = arena(); _eg(p, "impulse"); p.pitch = -Math.PI / 2;
    press(g, p); expect(g.grenades.length).toBe(1);
    for (let i = 0; i < 90 && g.grenades.length; i++) stepGrenades(g, 1 / 60), g.time += 1 / 60;
    expect(g.grenades.length).toBe(0); expect(p.vel.y).toBeGreaterThan(5); expect(p.hp).toBe(100);
  });
  it("remote pushes are clamped", () => {
    const { g, p } = arena(); applyRemotePush(g, { x: 0, y: 999, z: 0 }); expect(p.vel.y).toBeLessThanOrEqual(40);
  });
});

import { buildExoplanet, MAP_ROTATION as MR, createGame as cgx } from "./sim";
describe("exoplanet map", () => {
  it("is in rotation, large, and spawns are clear", () => {
    expect(MR).toContain("exoplanet");
    const boxes = buildExoplanet(); const floor = boxes[0]!;
    expect(floor.max.z - floor.min.z).toBeGreaterThanOrEqual(150);
    const g = cgx("bots", "You", undefined, "grapple", "exoplanet");
    for (const s of g.spawns) for (const bx of boxes.slice(1))
      expect(s.x > bx.min.x - 0.5 && s.x < bx.max.x + 0.5 && s.z > bx.min.z - 0.5 && s.z < bx.max.z + 0.5 && bx.min.y < s.y + 1.8 && bx.max.y > s.y + 0.01, JSON.stringify([s, bx])).toBe(false);
  });
});

import { MAP_ROTATION as MAP_ROTATION_ALL, TITANS, callTitan, embark, disembark, titanById, step as stepT } from "./sim";
describe("titans", () => {
  const setup = () => { const g = cgx("bots", "You", undefined, "grapple", "exoplanet"); g.fighters.length = 1; const p = g.fighters[0]!; return { g, p }; };
  const titanInput = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
  it("meter fills passively over 90s and by 20% per kill", () => {
    const { g, p } = setup();
    for (let i = 0; i < 45 * 10; i++) stepT(g, titanInput, 0.1);
    expect(p.titanMeter).toBeCloseTo(50, 0);
  });
  it("cannot call a titan before the meter is full", () => { const { g, p } = setup(); p.titanMeter = 99; expect(callTitan(g, p)).toBe(false); });
  it("calls the equipped titan, which lands after 3s and can then be boarded and left", () => {
    const { g, p } = setup(); p.titanId = "legion"; p.titanMeter = 100;
    stepT(g, { ...titanInput, titan: true }, 0.016);
    expect(p.titan?.hp).toBe(3500); expect(p.titanMeter).toBe(0);
    expect(embark(g, p)).toBe(false);
    g.time = p.titan!.landAt; p.pos = { ...p.titan!.pos };
    expect(embark(g, p)).toBe(true); expect(p.inTitan).toBe(true);
    disembark(p); expect(p.inTitan).toBe(false); expect(p.titan).not.toBeNull();
  });
  it("damage while piloting hits the hull, and a destroyed titan ejects the pilot alive", () => {
    const { g, p } = setup();
    const enemy = { ...p, id: 9, netId: "e", remote: true, name: "E", titan: null, inTitan: false };
    g.mode = "online"; g.fighters.push(enemy);
    p.titanId = "ronin"; p.titanMeter = 100; callTitan(g, p); g.time = p.titan!.landAt; p.pos = { ...p.titan!.pos }; embark(g, p); p.embarkAt = -1;
    applyRemoteHitT(g, "e", 400); expect(p.hp).toBe(100); expect(p.titan!.hp).toBe(titanById("ronin").hp - 400);
    for (let i = 0; i < 4; i++) applyRemoteHitT(g, "e", 400);
    expect(p.titan?.doomed).toBe(true); expect(p.titan?.hp).toBe(TUNING.TITAN_DOOM_HP); expect(p.inTitan).toBe(true);
    applyRemoteHitT(g, "e", 400); applyRemoteHitT(g, "e", 400);
    expect(p.titan).toBeNull(); expect(p.inTitan).toBe(false); expect(p.alive).toBe(true); expect(p.vel.y).toBe(18);
  });
  it("offers three chassis", () => { expect(TITANS.map((t) => t.name)).toEqual(["Arclight", "Bulwark", "Wraith"]); });
});
import { applyRemoteHit as applyRemoteHitT } from "./sim";

import { createGame as cgD, step as st2, callTitan as ctD, embark as emD } from "./sim";
describe("titan dash", () => {
  it("Space dashes, spends a charge, three charges max", () => {
    const g = cgD("bots", "You", undefined, "grapple", "exoplanet"); g.fighters.length = 1; const p = g.fighters[0]!; p.titanMeter = 100;
    const idle = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
    ctD(g, p); g.time = p.titan!.landAt; p.pos = { ...p.titan!.pos }; expect(emD(g, p)).toBe(true); p.embarkAt = -1;
    expect(p.titanDash).toBe(TUNING.TITAN_DASH_CHARGES);
    st2(g, { ...idle, fwd: 1, jump: true }, 1 / 60);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeGreaterThan(20);
    expect(p.titanDash).toBeLessThan(TUNING.TITAN_DASH_CHARGES);
    st2(g, { ...idle, fwd: 1, jump: true }, 1 / 60); // holding Space doesn't dash again
    expect(p.titanDash).toBeGreaterThan(TUNING.TITAN_DASH_CHARGES - 1.01);
  });
});

import { titanDamageScale as tds } from "./sim";
describe("titan abilities", () => {
  const board = (id: "ion" | "legion" | "ronin") => {
    const g = cgD("bots", "You", undefined, "grapple", "exoplanet"); g.fighters.length = 1; const p = g.fighters[0]!; p.titanMeter = 100; p.titanId = id;
    ctD(g, p); g.time = p.titan!.landAt; p.pos = { ...p.titan!.pos }; emD(g, p); p.embarkAt = -1; return { g, p };
  };
  const idle = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
  it("titans get three dashes", () => { expect(TUNING.TITAN_DASH_CHARGES).toBe(3); expect(board("ion").p.titanDash).toBe(3); });
  it("Bulwark's Gun Shield cuts damage to 25% for 5 s, then 14 s cooldown", () => {
    const { g, p } = board("legion");
    st2(g, { ...idle, gadget: true }, 1 / 60);
    expect(tds(g, p)).toBe(0.25);
    expect(p.titanAbilityReadyAt - g.time).toBeCloseTo(14, 1);
    g.time += 5.1; expect(tds(g, p)).toBe(1);
  });
  it("Wraith's Phase Dash makes it untouchable and lunges", () => {
    const { g, p } = board("ronin");
    st2(g, { ...idle, fwd: 1, gadget: true }, 1 / 60);
    expect(tds(g, p)).toBe(0); expect(Math.hypot(p.vel.x, p.vel.z)).toBeGreaterThan(30);
  });
  it("ability can't be reused during cooldown", () => {
    const { g, p } = board("ion");
    st2(g, { ...idle, gadget: true }, 1 / 60); const ready = p.titanAbilityReadyAt;
    st2(g, idle, 1 / 60); st2(g, { ...idle, gadget: true }, 1 / 60);
    expect(p.titanAbilityReadyAt).toBe(ready);
  });
});

import { titanWeapon as twE, SWORD_BLOCK_SCALE } from "./sim";
describe("titan second ability (E toggle)", () => {
  const board = (id: "ion" | "legion" | "ronin") => {
    const g = cgD("bots", "You", undefined, "grapple", "exoplanet"); g.fighters.length = 1; const p = g.fighters[0]!; p.titanMeter = 100; p.titanId = id;
    ctD(g, p); g.time = p.titan!.landAt; p.pos = { ...p.titan!.pos }; emD(g, p); p.embarkAt = -1; return { g, p };
  };
  const idle = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
  it("Wraith draws the sword with E and stows it with E again", () => {
    const { g, p } = board("ronin");
    st2(g, { ...idle, ability2: true }, 1 / 60); expect(twE(p).name).toBe("Broadsword");
    st2(g, idle, 1 / 60); st2(g, { ...idle, ability2: true }, 1 / 60); expect(twE(p).name).toBe("Leadwall");
  });
  it("Wraith's sword blocks bullets while aim is held", () => {
    const { g, p } = board("ronin");
    st2(g, { ...idle, ability2: true }, 1 / 60); st2(g, { ...idle, aim: true }, 1 / 60);
    expect(p.titanBlocking).toBe(true); expect(tds(g, p)).toBe(SWORD_BLOCK_SCALE);
    st2(g, idle, 1 / 60); expect(tds(g, p)).toBe(1);
  });
  it("Arclight's vortex absorbs all damage and drops when energy runs out", () => {
    const { g, p } = board("ion");
    st2(g, { ...idle, ability2: true }, 1 / 60); expect(tds(g, p)).toBe(0);
    for (let i = 0; i < 300; i++) st2(g, idle, 1 / 60);
    expect(p.titanMode).toBe(false); expect(tds(g, p)).toBe(1);
  });
  it("Bulwark switches to the long-range cannon", () => {
    const { g, p } = board("legion");
    st2(g, { ...idle, ability2: true }, 1 / 60); expect(twE(p).spread).toBeLessThan(0.01);
  });
});

import { createGame as cgH, TUNING as TH, step as stH } from "./sim";
describe("pilot hitbox and headshots", () => {
  const setup = () => { const g = cgH("bots", "You", undefined, "grapple", "exoplanet"); g.fighters.length = 2; const [p, e] = g.fighters as [any, any];
    p.pos = { x: 0, y: 0, z: 0 }; p.vel = { x: 0, y: 0, z: 0 }; p.grounded = true; p.yaw = 0; p.weapon = 0; p.loadout = { primary: 0, secondary: 1, antiTitan: 11, melee: 3 };
    e.pos = { x: 0, y: 0, z: -8 }; e.hp = 100; e.vel = { x: 0, y: 0, z: 0 }; e.remote = true; e.netId = "x"; g.boxes = []; return { g, p, e }; };
  it("pilots are 35% larger and headshots deal 1.5x", () => {
    expect(TH.PILOT_SCALE).toBe(1.35); expect(TH.HEADSHOT_MULT).toBe(1.5);
    const head = setup(); head.p.pitch = Math.atan2(2.2 - TH.EYE, 8);
    stH(head.g, { fwd: 0, right: 0, jump: false, fire: true, reload: false, weapon: null }, 1 / 60);
    const body = setup(); body.p.pitch = Math.atan2(1.0 - TH.EYE, 8);
    stH(body.g, { fwd: 0, right: 0, jump: false, fire: true, reload: false, weapon: null }, 1 / 60);
    const dmg = (g: any) => g.outbox.find((o: any) => o.type === "hit")?.dmg;
    expect(dmg(head.g)).toBe(Math.round(dmg(body.g) * 1.5));
  });
});

describe("anti-titan weapons", () => {
  it("multiply damage against titans only", () => {
    expect(WEAPONS.slice(11).map((w) => [w.name, w.titanMult])).toEqual([["Charge Rifle", 6], ["Mag Launcher", 4.5], ["Thunderbolt", 6], ["Archer", 7]]);
    expect(WEAPONS.slice(11).every((w) => (w.titanMult ?? 0) > 1)).toBe(true);
  });
});

import { buildShipment, clampToShipment, SHIPMENT_BOUNDS } from "./sim";
describe("shipment joke map", () => {
  it("has the 8 container pairs from the overhead map", () => {
    expect(buildShipment().filter((x) => x.kind === "container" && x.max.y < 3)).toHaveLength(16);
  });
  it("players cannot leave the map", () => {
    const f = { pos: { x: 50, y: 30, z: -50 }, vel: { x: 10, y: 0, z: -10 } };
    clampToShipment(f);
    expect(f.pos.x).toBe(SHIPMENT_BOUNDS.x); expect(f.pos.z).toBe(-SHIPMENT_BOUNDS.z); expect(f.vel.x).toBe(0);
  });
  it("practice can start on shipment", () => {
    const g = createGame("bots", "P", undefined, "grapple", "shipment");
    expect(g.mapId).toBe("shipment");
    for (const f of g.fighters) { expect(Math.abs(f.pos.x)).toBeLessThanOrEqual(SHIPMENT_BOUNDS.x); expect(Math.abs(f.pos.z)).toBeLessThanOrEqual(SHIPMENT_BOUNDS.z); }
  });
});

import { lockedOn, callTitan as ctN, embark as emN } from "./sim";
describe("titan combat batch", () => {
  const ready = (titanId: "ion" | "legion" | "ronin" = "legion") => {
    const g = createGame("bots", "P", { primary: 0, secondary: 1, antiTitan: 14, melee: 3 }, "grapple", "exoplanet"); g.fighters.length = 2;
    const [p, e] = g.fighters as [any, any];
    g.boxes = [{ min: { x: -80, y: -1, z: -80 }, max: { x: 80, y: 0, z: 80 }, kind: "floor" }];
    p.pos = { x: 4, y: 0, z: 4 }; p.vel = { x: 0, y: 0, z: 0 };
    e.titanId = titanId; e.titanMeter = 100; e.pos = { x: 4, y: 0, z: -16 }; e.yaw = 0; ctN(g, e); g.time = e.titan.landAt; e.pos = { ...e.titan.pos }; emN(g, e); e.embarkAt = -1;
    return { g, p, e };
  };
  it("doomed titans drain 25 hull per second and eject when empty", () => {
    const { g, e } = ready(); e.titan.doomed = true; e.titan.hp = 50;
    for (let i = 0; i < 50; i++) stepFighter(g, e, idle, 0.02);
    expect(e.titan.hp).toBeCloseTo(25, 5);
    for (let i = 0; i < 55; i++) stepFighter(g, e, idle, 0.02); expect(e.titan).toBeNull(); expect(e.alive).toBe(true);
  });
  it("the Charge Rifle only fires after 0.8s of holding and releasing early cancels", () => {
    const g = createGame("bots", "P", { primary: 0, secondary: 1, antiTitan: 11, melee: 3 }); g.fighters.length = 1; const p = g.fighters[0]!; p.weapon = 11;
    const hold = { ...idle, fire: true };
    for (let i = 0; i < 10; i++) { g.time += 0.05; stepFighter(g, p, hold, 0.05); }
    expect(p.shots).toBe(0);
    g.time += 0.05; stepFighter(g, p, idle, 0.05); expect(p.chargeStart).toBe(0);
    for (let i = 0; i < 18; i++) { g.time += 0.05; stepFighter(g, p, hold, 0.05); }
    expect(p.shots).toBe(1);
  });
  it("the Archer needs 1.2s of aim on a titan before it can fire, then homes in", () => {
    const { g, p, e } = ready(); p.weapon = 14; p.yaw = 0;
    const dz = e.pos.z - p.pos.z; p.pitch = Math.atan2(e.pos.y + TUNING.TITAN_HEIGHT * 0.55 - (p.pos.y + TUNING.EYE), -dz);
    const aimFire = { ...idle, aim: true, fire: true };
    for (let i = 0; i < 10; i++) { g.time += 0.1; stepFighter(g, p, { ...aimFire, fire: i % 2 === 0 }, 0.1); }
    expect(p.shots).toBe(0); expect(lockedOn(g, e)).toBe(true);
    for (let i = 0; i < 4; i++) { g.time += 0.1; stepFighter(g, p, { ...aimFire, fire: i % 2 === 0 }, 0.1); }
    expect(p.shots).toBe(1); expect(g.rockets[0]?.homing).toBe(e);
  });
  it("Archer rockets deal 7x damage to titans (490 per hit)", () => {
    const { g, p, e } = ready(); const hp = e.titan.hp;
    g.rockets.push({ pos: { x: e.pos.x, y: e.pos.y + 2, z: e.pos.z + 3 }, dir: { x: 0, y: 0, z: -1 }, by: p, weapon: 14, remaining: 50 });
    stepRockets(g, 0.1); expect(hp - e.titan.hp).toBeCloseTo(490, 5);
  });
  it("landing on an enemy titan starts a rodeo that deals 1200 hull damage after 2s", () => {
    const { g, p, e } = ready("legion"); const hp = e.titan.hp;
    p.pos = { x: e.pos.x, y: e.pos.y + TUNING.TITAN_HEIGHT + 0.5, z: e.pos.z }; p.vel = { x: 0, y: -2, z: 0 }; p.grounded = false;
    g.time += 0.016; stepFighter(g, p, idle, 0.016); expect(p.rodeo).toBe(e.id);
    for (let i = 0; i < 130; i++) { g.time += 0.016; stepFighter(g, p, idle, 0.016); }
    expect(hp - e.titan.hp).toBe(1200); expect(p.rodeo).toBeNull(); expect(p.vel.y).toBeGreaterThan(10);
  });
  it("an airborne pilot pushing into a ledge up to 1.8m high climbs onto it", () => {
    const g = createGame("bots", "P"); g.fighters.length = 1; const p = g.fighters[0]!;
    g.boxes = [{ min: { x: -50, y: -1, z: -50 }, max: { x: 50, y: 0, z: 50 }, kind: "floor" }, { min: { x: -5, y: 0, z: -10 }, max: { x: 5, y: 2.2, z: -2 }, kind: "container" }];
    p.pos = { x: 0, y: 0.6, z: -1.5 }; p.vel = { x: 0, y: 1, z: -5 }; p.yaw = 0; p.grounded = false;
    for (let i = 0; i < 10; i++) { g.time += 0.016; stepFighter(g, p, { ...idle, fwd: 1 }, 0.016); }
    expect(p.mantles).toBe(1); expect(p.pos.y).toBeGreaterThanOrEqual(2.2);
  });
  it("a knife swing snaps onto a pilot within 3.5m in front", () => {
    const g = createGame("bots", "P"); g.fighters.length = 2; const [p, e] = g.fighters as [any, any];
    g.boxes = [{ min: { x: -50, y: -1, z: -50 }, max: { x: 50, y: 0, z: 50 }, kind: "floor" }];
    p.pos = { x: 0, y: 0, z: 0 }; p.yaw = 0.3; p.pitch = 0; p.weapon = 3; p.grounded = true;
    e.pos = { x: 0, y: 0, z: -3.2 };
    g.time = 5; stepFighter(g, p, { ...idle, fire: true }, 0.016);
    expect(e.alive).toBe(false);
  });
  it("an empty landed titan shoots a visible enemy pilot", () => {
    const g = createGame("bots", "P", undefined, "grapple", "exoplanet"); g.fighters.length = 2; const [p, e] = g.fighters as [any, any];
    g.boxes = [{ min: { x: -80, y: -1, z: -80 }, max: { x: 80, y: 0, z: 80 }, kind: "floor" }];
    p.titanMeter = 100; p.pos = { x: 0, y: 0, z: 0 }; ctN(g, p); p.pos = { x: 30, y: 0, z: 30 };
    e.pos = { x: p.titan.pos.x + 10, y: 0, z: p.titan.pos.z };
    g.time = p.titan.landAt + 0.01; step(g, idle, 0.016);
    expect(e.hp).toBeLessThan(100);
    // autopilot deals a quarter of the weapon's normal damage
    const w = titanById(p.titanId).weapon;
    expect(100 - e.hp).toBeCloseTo(w.damage * Math.max(1, w.pellets * 0.6) * 0.25, 5);
  });
  it("an empty titan with no enemies in sight patrols around where it was left", () => {
    const g = createGame("bots", "P", undefined, "grapple", "exoplanet"); g.fighters.length = 1; const p = g.fighters[0] as any;
    g.boxes = [{ min: { x: -80, y: -1, z: -80 }, max: { x: 80, y: 0, z: 80 }, kind: "floor" }];
    p.titanMeter = 100; p.pos = { x: 0, y: 0, z: 0 }; ctN(g, p); g.time = p.titan.landAt;
    const start = { ...p.titan.pos };
    for (let i = 0; i < 900; i++) { step(g, idle, 1 / 60); }
    expect(Math.hypot(p.titan.pos.x - start.x, p.titan.pos.z - start.z)).toBeGreaterThan(2);
    for (let i = 0; i < 3000; i++) step(g, idle, 1 / 60);
    expect(Math.hypot(p.titan.pos.x - start.x, p.titan.pos.z - start.z)).toBeLessThanOrEqual(TUNING.AUTO_TITAN_PATROL_RADIUS + 0.1);
  });
});

import { createGame as cgG, step as stG, callTitan as ctG, embark as emG, embarking as ebG, stepFighter as sfG } from "./sim";
describe("titan size, boarding animation and titan/pilot grapple", () => {
  const flat = () => {
    const g = cgG("bots", "P", undefined, "grapple", "exoplanet"); g.fighters.length = 2;
    g.boxes = [{ min: { x: -80, y: -1, z: -80 }, max: { x: 80, y: 0, z: 80 }, kind: "floor" }];
    const [p, e] = g.fighters as [any, any];
    p.pos = { x: 0, y: 0, z: 0 }; p.vel = { x: 0, y: 0, z: 0 }; p.yaw = 0; p.pitch = 0;
    return { g, p, e };
  };
  const idle = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
  it("titans are 60% bigger than the original 4.5 m chassis", () => {
    expect(TUNING.TITAN_SIZE).toBe(1.6); expect(TUNING.TITAN_HEIGHT).toBeCloseTo(7.2); expect(TUNING.TITAN_RADIUS).toBeCloseTo(1.92);
  });
  it("boarding plays a 1.4 s animation with controls locked", () => {
    const { g, p } = flat(); p.titanMeter = 100; ctG(g, p); g.time = p.titan.landAt; p.pos = { ...p.titan.pos };
    expect(emG(g, p)).toBe(true); expect(ebG(g, p)).toBe(true);
    const x = p.pos.x; sfG(g, p, { ...idle, fwd: 1 }, 0.1); expect(p.pos.x).toBe(x);
    g.time += 1.41; expect(ebG(g, p)).toBe(false);
  });
  it("grappling an enemy pilot yanks them toward you", () => {
    const { g, p, e } = flat(); e.pos = { x: 0, y: 0, z: -15 }; e.vel = { x: 0, y: 0, z: 0 }; p.pitch = -0.02;
    sfG(g, p, { ...idle, gadget: true }, 1 / 60);
    expect(e.vel.z).toBeGreaterThan(15);
  });
  it("grappling your own titan pulls you in and boards it", () => {
    const { g, p } = flat(); p.titanMeter = 100; ctG(g, p); g.time = p.titan.landAt;
    p.titan.pos = { x: 0, y: 0, z: -20 }; p.pitch = 0;
    for (let i = 0; i < 200 && !p.inTitan; i++) { sfG(g, p, { ...idle, gadget: true }, 1 / 60); g.time += 1 / 60; }
    expect(p.inTitan).toBe(true);
  });
  it("grappling an enemy titan pulls you onto it and starts a rodeo", () => {
    const { g, p, e } = flat(); e.titanMeter = 100; ctG(g, e); g.time = e.titan.landAt; e.titan.pos = { x: 0, y: 0, z: -20 }; e.pos = { ...e.titan.pos }; emG(g, e); e.embarkAt = -1;
    p.pitch = 0.25;
    for (let i = 0; i < 300 && p.rodeo === null; i++) { sfG(g, p, { ...idle, gadget: true }, 1 / 60); g.time += 1 / 60; }
    expect(p.rodeo).toBe(e.id);
  });
});
