import { describe, expect, it } from "vitest";
import { DEFAULT_WALLET, SKINS, buySkin, equipSkin, matchReward, normalizeWallet } from "./economy";

describe("economy", () => {
  it("pays 10 per kill", () => expect(matchReward(7, false)).toBe(70));
  it("adds 250 for a win", () => expect(matchReward(20, true)).toBe(450));
  it("offers 5 purchasable skins", () => expect(SKINS.filter((s) => s.price > 0)).toHaveLength(5));
  it("buys and equips only when affordable", () => {
    expect(buySkin({ ...DEFAULT_WALLET, coins: 199 }, "arctic").owned).not.toContain("arctic");
    const w = buySkin({ ...DEFAULT_WALLET, coins: 250 }, "arctic");
    expect(w).toEqual({ coins: 50, owned: ["default", "arctic"], equipped: "arctic" });
    expect(equipSkin(w, "gilded").equipped).toBe("arctic");
  });
  it("repairs bad saves", () => expect(normalizeWallet({ coins: -5, owned: ["x"], equipped: "x" })).toEqual(DEFAULT_WALLET));
});
