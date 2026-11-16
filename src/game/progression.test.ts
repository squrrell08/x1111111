import { describe, it, expect } from "vitest";
import { RAILGUN } from "./progression";
import { SKINS } from "./economy";
import { WEAPONS, normalizeLoadout, SLOT_WEAPONS } from "./sim";
import { profileFromRow } from "./account";
import { normalizeAttachments } from "./attachments";

const row = { id: "x", kills: 0, deaths: 0, assists: 0, damage_dealt: 0, username: "a", display_name: "A", coins: 0, owned: [], equipped: "gilded", loadout: { primary: RAILGUN, secondary: 1, melee: 3 }, gadget: "grapple", xp: 0 };
describe("everything unlocked (levels off)", () => {
  it("a brand new account owns every skin", () => expect(profileFromRow(row).wallet.owned).toHaveLength(SKINS.length));
  it("a brand new account can equip the Arc-Rail", () => expect(profileFromRow(row).loadout.primary).toBe(RAILGUN));
  it("rail gun: 5 mag, one shot", () => {
    const rg = WEAPONS[RAILGUN]!;
    expect(rg.mag).toBe(5); expect(rg.damage).toBeGreaterThanOrEqual(100); expect(SLOT_WEAPONS.primary).toContain(RAILGUN);
    expect(normalizeLoadout({ primary: RAILGUN, secondary: 1, melee: 3 }).primary).toBe(RAILGUN);
  });
  it("only one attachment per weapon", () => {
    expect(normalizeAttachments({ 0: { muzzle: "brake", mag: "extmag", grip: "agrip" } }, 50, WEAPONS)).toEqual({ 0: { muzzle: "brake" } });
  });
});
