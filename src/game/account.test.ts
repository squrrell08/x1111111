import { describe, it, expect } from "vitest";
import { kdRatio, accountEmail, usernameError, effectiveKit, canEarn, guestName, profileFromRow } from "./account";

describe("accounts", () => {
  it("guests get the AR, SMG, knife and Grapple kit with default skin", () => {
    expect(effectiveKit(null)).toEqual({ loadout: { primary: 0, secondary: 1, antiTitan: 11, melee: 3 }, gadget: "grapple", skin: "default" });
  });
  it("guests earn no GammaCoins", () => { expect(canEarn(null)).toBe(false); });
  it("guest names look like Pilot-###", () => { expect(guestName(0)).toBe("Pilot-100"); expect(guestName(0.999)).toMatch(/^Pilot-\d{3}$/); });
  it("accounts use name only, mapped to a private address", () => {
    expect(accountEmail(" Ace_7 ")).toBe("ace_7@players.gamma.local");
    expect(usernameError("ab")).not.toBeNull();
    expect(usernameError("bad name")).not.toBeNull();
    expect(usernameError("Ace_7")).toBeNull();
  });
  it("signed-in players use their saved kit", () => {
    const p = profileFromRow({ id: "x", kills: 9, deaths: 4, assists: 2, damage_dealt: 1500, username: "ace", display_name: "Ace", coins: 50, owned: ["default", "arctic"], equipped: "arctic", loadout: { primary: 5, secondary: 9, melee: 3 }, gadget: "stim", xp: 1000 });
    expect(effectiveKit(p)).toEqual({ loadout: { primary: 5, secondary: 9, antiTitan: 11, melee: 3 }, gadget: "stim", skin: "arctic" });
    expect(canEarn(p)).toBe(true);
    expect(p.stats).toEqual({ kills: 9, deaths: 4, assists: 2, damage: 1500 });
  });
  it("K/D ratio", () => { expect(kdRatio({ kills: 9, deaths: 4 })).toBe("2.25"); expect(kdRatio({ kills: 5, deaths: 0 })).toBe("5.00"); });
});
