import { describe, it, expect } from "vitest";
import { applyAttachments, normalizeAttachments, attachmentSlotsFor } from "./attachments";
import { WEAPONS, createGame, step, equipAttachments, weaponStats } from "./sim";
import { XP_PER_WIN } from "./progression";

describe("attachments", () => {
  it("a win gives 250 XP", () => expect(XP_PER_WIN).toBe(250));
  it("extended mag adds 50% ammo", () => expect(applyAttachments(WEAPONS[0]!, { mag: "extmag" }).mag).toBe(45));
  it("compensator cuts recoil 25%", () => expect(applyAttachments(WEAPONS[0]!, { muzzle: "comp" }).recoilMul).toBe(0.75));
  it("locked attachments are dropped", () => {
    expect(normalizeAttachments({ 0: { muzzle: "comp", grip: "agrip" } }, 50, WEAPONS)).toEqual({ 0: { muzzle: "comp" } });
    expect(normalizeAttachments({ 0: { muzzle: "extmag" } }, 50, WEAPONS)).toEqual({});
  });
  it("knife takes none, rail gun takes all", () => {
    expect(attachmentSlotsFor(WEAPONS[3])).toEqual([]); expect(attachmentSlotsFor(WEAPONS[10])).toEqual(["muzzle", "mag", "grip"]);
  });
  it("the simulation uses attachment stats", () => {
    const g = createGame("bots"); const p = g.fighters[0]!;
    equipAttachments(p, { 0: { mag: "extmag", muzzle: "comp" } });
    expect(p.ammo[0]).toBe(45); expect(weaponStats(p, 0)!.mag).toBe(45);
  });
});
import { applyAttachments as aa, attachmentById as ab, attachmentFits as af } from "./attachments";
import { TUNING as T } from "./sim";
describe("rocket launcher", () => {
  it("extended mag gives a 3 round mag, nothing else fits", () => {
    expect(aa(WEAPONS[9]!, { mag: "extmag" }).mag).toBe(3);
    expect(af(WEAPONS[9], ab("speedmag")!)).toBe(false);
    expect(af(WEAPONS[9], ab("comp")!)).toBe(false);
  });
  it("stronger rocket jump, less self damage", () => {
    expect(T.ROCKET_JUMP_IMPULSE).toBe(30); expect(T.ROCKET_SELF_DAMAGE).toBe(0.15);
  });
});

import { createGame as cg, stepFighter as sf } from "./sim";
describe("auto reload & rail gun", () => {
  it("rail gun is full auto, 1200 rpm, 5 rounds", () => { expect(WEAPONS[10]).toMatchObject({ auto: true, rpm: 1200, mag: 5 }); });
  it("reloads automatically when the mag empties", () => {
    const g = cg("bots"); const p = g.fighters[0]!; p.weapon = 5; p.ammo[5] = 1;
    sf(g, p, { fwd: 0, right: 0, jump: false, fire: true, reload: false, weapon: null }, 0);
    expect(p.ammo[5]).toBe(0); expect(p.reloadUntil).toBeGreaterThan(0);
  });
});

describe("rail gun extended mag", () => {
  it("gives 120 rounds and no recoil", () => {
    const r = aa(WEAPONS[10]!, { mag: "extmag", muzzle: "comp" }, true);
    expect(r.mag).toBe(120); expect(r.recoilMul).toBe(0);
  });
});
