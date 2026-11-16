import { describe, it, expect } from "vitest";
import { levelFromXp, levelProgress, xpToNext, XP_PER_KILL, weaponUnlocked, RAILGUN } from "./progression";
import { SKINS, skinsForLevel } from "./economy";
import { WEAPONS, normalizeLoadout, SLOT_WEAPONS } from "./sim";

describe("leveling", () => {
  it("each level needs 100 more XP", () => { expect(xpToNext(1)).toBe(100); expect(xpToNext(2)).toBe(200); expect(xpToNext(50)).toBe(5000); });
  it("levels from XP", () => {
    expect(levelFromXp(0)).toBe(1); expect(levelFromXp(99)).toBe(1); expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(299)).toBe(2); expect(levelFromXp(300)).toBe(3); expect(levelFromXp(10_000_000)).toBe(50);
    expect(levelProgress(150)).toEqual({ level: 2, into: 50, need: 200 });
  });
  it("a kill is 50 XP", () => expect(XP_PER_KILL).toBe(50));
  it("skins are level rewards, not purchases", () => {
    expect(SKINS.filter((s) => s.level > 1)).toHaveLength(5);
    expect(skinsForLevel(1)).toEqual(["default"]);
    expect(skinsForLevel(50)).toHaveLength(6);
  });
  it("rail gun: 5 mag, one shot, unlocked at 50 only", () => {
    const rg = WEAPONS[RAILGUN]!;
    expect(rg.mag).toBe(5); expect(rg.damage).toBeGreaterThanOrEqual(100); expect(rg.pierce).toBe(true);
    expect(SLOT_WEAPONS.primary).toContain(RAILGUN);
    expect(weaponUnlocked(RAILGUN, 49)).toBe(false); expect(weaponUnlocked(RAILGUN, 50)).toBe(true);
    expect(normalizeLoadout({ primary: RAILGUN, secondary: 1, melee: 3 }, 49).primary).toBe(0);
    expect(normalizeLoadout({ primary: RAILGUN, secondary: 1, melee: 3 }, 50).primary).toBe(RAILGUN);
  });
});

import { XP_PER_ASSIST } from "./progression";
import { ATTACHMENTS } from "./attachments";
describe("xp and attachment unlocks", () => {
  it("an assist is 25 XP", () => expect(XP_PER_ASSIST).toBe(25));
  it("every attachment unlocks between levels 1 and 9", () => {
    for (const a of ATTACHMENTS) { expect(a.level).toBeGreaterThanOrEqual(1); expect(a.level).toBeLessThanOrEqual(9); }
  });
});
