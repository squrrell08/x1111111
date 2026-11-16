import { describe, expect, it } from "vitest";
import { DEFAULT_WALLET, equipSkin, matchReward, normalizeWallet } from "./economy";

describe("economy", () => {
  it("pays 10 per kill", () => expect(matchReward(7, false)).toBe(70));
  it("adds 250 for a win", () => expect(matchReward(20, true)).toBe(450));
  it("equips only unlocked skins", () => expect(equipSkin(DEFAULT_WALLET, "gilded").equipped).toBe("default"));
  it("repairs bad saves", () => expect(normalizeWallet({ coins: -5, owned: ["x"], equipped: "x" })).toEqual(DEFAULT_WALLET));
});
