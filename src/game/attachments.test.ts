import { describe, it, expect } from "vitest";
import { applyAttachments, normalizeAttachments, attachmentSlotsFor } from "./attachments";
import { WEAPONS, createGame, step, equipAttachments, weaponStats } from "./sim";
import { XP_PER_WIN } from "./progression";

describe("attachments", () => {
  it("a win gives 250 XP", () => expect(XP_PER_WIN).toBe(250));
  it("extended mag adds 50% ammo", () => expect(applyAttachments(WEAPONS[0]!, { mag: "extmag" }).mag).toBe(45));
  it("compensator cuts recoil 25%", () => expect(applyAttachments(WEAPONS[0]!, { muzzle: "comp" }).recoilMul).toBe(0.75));
  it("locked attachments are dropped", () => {
    expect(normalizeAttachments({ 0: { muzzle: "comp", grip: "agrip" } }, 5, WEAPONS)).toEqual({ 0: { muzzle: "comp" } });
    expect(normalizeAttachments({ 0: { muzzle: "extmag" } }, 50, WEAPONS)).toEqual({});
  });
  it("knife and rail gun take none", () => {
    expect(attachmentSlotsFor(WEAPONS[3])).toEqual([]); expect(attachmentSlotsFor(WEAPONS[10])).toEqual([]);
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
