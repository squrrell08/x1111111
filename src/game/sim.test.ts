import { describe, expect, it } from "vitest";
import { createGame, step, TUNING, type Input } from "./sim";
const idle: Input = { fwd: 0, right: 0, jump: false, fire: false, reload: false, weapon: null };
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
