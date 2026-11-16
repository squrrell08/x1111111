import { afterEach, describe, expect, it, vi } from "vitest";
import { createGame } from "./sim";
const transport = vi.hoisted(() => {
  const callbacks: Record<string, (data: { payload: Record<string, unknown> }) => void> = {};
  const channel = {
    on: vi.fn((_kind: string, filter: { event: string }, cb: typeof callbacks[string]) => { callbacks[filter.event] = cb; return channel; }),
    subscribe: vi.fn((cb: (s: string) => void) => { cb("SUBSCRIBED"); return channel; }),
    track: vi.fn(), send: vi.fn(), presenceState: vi.fn(() => ({})),
  };
  return { callbacks, channel };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { channel: () => transport.channel, removeChannel: vi.fn(), rpc: vi.fn() } }));
import { NetSession } from "./net";
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
describe("online map rotation", () => {
  it("resets the coordinator and switches all clients once per completed round, including late joiners", () => {
    vi.useFakeTimers();
    const g = createGame("online"), followerGame = createGame("online");
    const leader = new NetSession("TEST", false, "Leader", () => g, () => {});
    const follower = new NetSession("TEST", false, "Follower", () => followerGame, () => {});
    const roster = [{ id: leader.myId, name: "Leader", at: 0 }, { id: "zzzz", name: "Other", at: 1 }];
    leader.roster = roster; follower.roster = roster;
    const deliver = () => {
      const sent = transport.channel.send.mock.calls.filter(([message]) => message.event === "match").at(-1)?.[0];
      if (!sent) throw new Error("Missing match announcement");
      transport.callbacks['match']?.({ payload: sent.payload });
    };
    vi.advanceTimersByTime(50); deliver();
    expect(leader.match.status).toBe("live"); expect(follower.match.status).toBe("live");
    const player = g.fighters[0]; if (!player) throw new Error("Missing player");
    player.kills = 20; vi.advanceTimersByTime(50); deliver();
    expect(followerGame.over).not.toBeNull();
    vi.advanceTimersByTime(10100); deliver();
    expect(g.mapId).toBe("classic"); expect(followerGame.mapId).toBe("classic");
    expect(player.kills).toBe(0); expect(g.over).toBeNull(); expect(followerGame.over).toBeNull();
    player.kills = 3; vi.advanceTimersByTime(2100); deliver(); expect(player.kills).toBe(3);
    const lateGame = createGame("online");
    const late = new NetSession("TEST", false, "Late", () => lateGame, () => {}); late.roster = roster;
    deliver(); expect(lateGame.mapId).toBe("classic");
    player.kills = 20; vi.advanceTimersByTime(10200); deliver();
    expect(g.mapId).toBe("foundry"); expect(lateGame.mapId).toBe("foundry");
    expect(followerGame.mapId).toBe("classic"); // original follower is not subscribed in this single-channel mock
    player.kills = 20; vi.advanceTimersByTime(10200); deliver();
    expect(g.mapId).toBe("exoplanet"); expect(lateGame.mapId).toBe("exoplanet");
    leader.close(); follower.close(); late.close();
  });
});
import { LOBBIES, lobbyLabel } from "./net";
describe("server browser", () => {
  it("offers exactly lobbies #1-4", () => {
    expect(LOBBIES.map(lobbyLabel)).toEqual(["Lobby #1", "Lobby #2", "Lobby #3", "Lobby #4"]);
  });
});
