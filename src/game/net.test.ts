import { afterEach, describe, expect, it, vi } from "vitest";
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
import { LOBBIES, lobbyLabel } from "./net";
describe("server browser", () => {
  it("offers exactly lobbies #1-4", () => {
    expect(LOBBIES.map(lobbyLabel)).toEqual(["Lobby #1", "Lobby #2", "Lobby #3", "Lobby #4"]);
  });
});
