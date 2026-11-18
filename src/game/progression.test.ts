import { describe, it, expect } from "vitest";
import { RAILGUN } from "./progression";
import { SKINS } from "./economy";
import { WEAPONS, normalizeLoadout, SLOT_WEAPONS, LOADOUT_SLOTS, weaponSight } from "./sim";
import { profileFromRow, accountWeaponAvailable } from "./account";
import { normalizeAttachments, applyAttachments } from "./attachments";

const row = { id: "x", kills: 0, deaths: 0, assists: 0, damage_dealt: 0, username: "a", display_name: "A", coins: 0, owned: [], equipped: "gilded", loadout: { primary: RAILGUN, secondary: 1, melee: 3 }, gadget: "grapple", xp: 0 };
describe("everything unlocked (levels off)", () => {
  it("a brand new account owns every skin", () => expect(profileFromRow(row).wallet.owned).toHaveLength(SKINS.length));
  it("only the admin account can equip the Arc-Rail", () => {
    expect(profileFromRow(row).loadout.primary).toBe(0);
    expect(profileFromRow(row, true).loadout.primary).toBe(RAILGUN);
    expect(accountWeaponAvailable(RAILGUN, false)).toBe(false); expect(accountWeaponAvailable(RAILGUN, true)).toBe(true);
  });
  it("rail gun extended mag: 120 rounds only for admin", () => {
    expect(applyAttachments(WEAPONS[RAILGUN]!, { mag: "extmag" }, true).mag).toBe(120);
    expect(applyAttachments(WEAPONS[RAILGUN]!, { mag: "extmag" }, false).mag).toBe(8);
  });
  it("rail gun has a scope", () => expect(weaponSight(RAILGUN)).toBe("scope"));
  it("anti-titan slot sits on key 3 and melee on key 4", () => {
    expect(LOADOUT_SLOTS).toEqual(["primary", "secondary", "antiTitan", "melee"]);
    expect(SLOT_WEAPONS.antiTitan.map((i) => WEAPONS[i]!.name)).toEqual(["Charge Rifle", "Mag Launcher", "Thunderbolt", "Archer"]);
  });
  it("rail gun: 5 mag, one shot", () => {
    const rg = WEAPONS[RAILGUN];
    if (!rg) throw new Error("Railgun missing");
    expect(rg.mag).toBe(5); expect(rg.damage).toBeGreaterThanOrEqual(100); expect(SLOT_WEAPONS.primary).toContain(RAILGUN);
    expect(normalizeLoadout({ primary: RAILGUN, secondary: 1, melee: 3 }).primary).toBe(RAILGUN);
  });
  it("only one attachment per weapon", () => {
    expect(normalizeAttachments({ 0: { muzzle: "brake", mag: "extmag", grip: "agrip" } }, 50, WEAPONS)).toEqual({ 0: { muzzle: "brake" } });
  });
});
