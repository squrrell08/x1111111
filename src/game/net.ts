// Online session over Lovable Cloud realtime (broadcast + presence).
// Client-authoritative: each player simulates itself; the shooter decides hits;
// each player owns its own deaths. The lowest presence id coordinates the match clock.
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  TUNING, WEAPONS, MAP_NAMES, tallyMapVotes, MAP_ROTATION, applyRemoteDeath, applyRemoteHit, applyRemotePush, embarking, isCloaked, removeRemote, resetRound, nextMap, upsertRemote, type Game, type MapId,
} from "./sim";

export const MAX_PLAYERS = 10;
export const MIN_PLAYERS = 2;
const NEXT_MATCH_DELAY = 10_000;

export type MatchInfo = {
  id: string; status: "waiting" | "live" | "ended";
  endsAt: number; // local clock ms
  nextAt: number; // local clock ms (ended -> next match)
  winners: string[]; reason: string;
  mapId: MapId;
};
type MatchWire = Omit<MatchInfo, "endsAt" | "nextAt"> & { remaining: number; nextIn: number };

/** Net send rate sized to the room so total messages stay within budget. */
export function tickHz(players: number) {
  if (players <= 4) return 8;
  if (players <= 6) return 6;
  if (players <= 8) return 4;
  return 3;
}

/** The fixed public server list. */
export const LOBBIES = ["LOBBY1"] as const;
export type LobbyInfo = { code: string; players: number; mapId: MapId; status: "empty" | "waiting" | "live" | "ended"; remaining: number };
export const lobbyLabel = (code: string) => `Lobby #${code.replace("LOBBY", "")}`;

export async function listLobbies(): Promise<LobbyInfo[]> {
  const { data, error } = await supabase.rpc("list_lobbies");
  if (error || !data) throw new Error(error?.message ?? "Couldn't load lobbies");
  return data.filter((r) => (LOBBIES as readonly string[]).includes(r.code)).map((r) => ({ code: r.code, players: r.players, remaining: r.remaining,
    mapId: (MAP_ROTATION as readonly string[]).includes(r.map_id) ? (r.map_id as MapId) : "exoplanet",
    status: (["empty", "waiting", "live", "ended"].includes(r.status) ? r.status : "empty") as LobbyInfo["status"] }));
}

export class NetSession {
  readonly myId = crypto.randomUUID();
  roster: { id: string; name: string; at: number }[] = [];
  match: MatchInfo = { id: "", status: "waiting", endsAt: 0, nextAt: 0, winners: [], reason: "", mapId: "exoplanet" };
  status = "connecting";
  private channel: RealtimeChannel;
  private loop: ReturnType<typeof setInterval>;
  private lastState = 0;
  private lastCoord = 0;
  private lastBeat = 0;
  private joinedAt = Date.now();
  private appliedRoundId = "";
  /** post-game map votes for the ended match, keyed by presence id */
  votes: Record<string, MapId> = {};
  myVote: MapId | null = null;
  /** admin joke-map request: set by the admin client, honoured when the next match starts */
  forceShipment = false;
  private forced: Record<string, boolean> = {};

  constructor(
    readonly code: string,
    readonly isPublic: boolean,
    private name: string,
    private getGame: () => Game,
    private onFull: () => void,
    /** signed-in account id; guests are null and never earn */
    private uid: string | null = null,
  ) {
    this.channel = supabase.channel(`gamma:${code}`, {
      config: { broadcast: { self: false }, presence: { key: this.myId } },
    });
    this.channel
      .on("broadcast", { event: "state" }, ({ payload }) => {
        if (this.roster.some((r) => r.id === payload.id)) this.forced[payload.id] = payload.fm === "shipment";
        if (payload.round === this.match.id && this.roster.some((r) => r.id === payload.id)) upsertRemote(this.getGame(), payload);
      })
      .on("broadcast", { event: "hit" }, ({ payload }) => {
        if (payload.round === this.match.id && payload.target === this.myId) applyRemoteHit(this.getGame(), payload.from, payload.dmg);
      })
      .on("broadcast", { event: "death" }, ({ payload }) => {
        if (payload.round !== this.match.id) return;
        applyRemoteDeath(this.getGame(), payload.from, payload.killer, payload.weapon, this.myId);
        // the killer claims its own kill XP; the backend checks the lobby is live with 2+ players
        if (payload.killer === this.myId && payload.from !== this.myId && this.uid && this.match.status === "live")
          void supabase.rpc("credit_kill", { _match: this.matchKey });
      })
      .on("broadcast", { event: "push" }, ({ payload }) => {
        if (payload.round === this.match.id && payload.target === this.myId) applyRemotePush(this.getGame(), payload);
      })
      .on("broadcast", { event: "vote" }, ({ payload }) => {
        if (payload.round === this.match.id && this.match.status === "ended" && MAP_ROTATION.includes(payload.map)) this.votes[payload.from] = payload.map;
      })
      .on("broadcast", { event: "match" }, ({ payload }) => {
        if (this.roster.slice().sort((a, b) => a.id.localeCompare(b.id))[0]?.id === payload.coordinator) this.adoptMatch(payload as MatchWire);
      })
      .on("presence", { event: "sync" }, () => {
        const st = this.channel.presenceState<{ name: string; at: number }>();
        this.roster = Object.entries(st)
          .map(([id, m]) => ({ id, name: m[0]?.name ?? "Player", at: m[0]?.at ?? 0 }))
          .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
        const g = this.getGame();
        for (const f of [...g.fighters]) if (f.remote && !this.roster.some((r) => r.id === f.netId)) removeRemote(g, f.netId!);
        const idx = this.roster.findIndex((r) => r.id === this.myId);
        if (idx >= MAX_PLAYERS) { this.status = "full"; this.close(); this.onFull(); }
      })
      .subscribe((s) => {
        this.status = s === "SUBSCRIBED" ? "connected" : s.toLowerCase();
        if (s === "SUBSCRIBED") this.channel.track({ name: this.name, at: this.joinedAt });
      });
    this.loop = setInterval(() => this.tick(), 50);
  }

  get isCoordinator() {
    return this.roster.length > 0 && [...this.roster].sort((a, b) => a.id.localeCompare(b.id))[0]!.id === this.myId;
  }

  private send(event: string, payload: object) {
    if (this.status !== "connected") return;
    void this.channel.send({ type: "broadcast", event, payload });
  }

  private adoptMatch(w: MatchWire) {
    const g = this.getGame(), now = Date.now();
    const isNew = w.id !== this.appliedRoundId;
    if (!(w.mapId in MAP_NAMES)) return;
    const prevId = this.match.id;
    if (prevId !== w.id) { this.votes = {}; this.myVote = null; }
    this.match = { ...w, endsAt: now + w.remaining, nextAt: now + w.nextIn };
    if (isNew && w.status === "live") {
      resetRound(g, w.mapId); this.appliedRoundId = w.id;
    }
    if (w.status === "ended") g.over = { winners: w.winners, reason: w.reason };
    else if (w.status === "live") g.over = null;
  }

  private wire(): MatchWire {
    const now = Date.now(), m = this.match;
    return { id: m.id, status: m.status, mapId: m.mapId, winners: m.winners, reason: m.reason, remaining: Math.max(0, m.endsAt - now), nextIn: Math.max(0, m.nextAt - now) };
  }

  private coordinate(now: number) {
    const g = this.getGame(), m = this.match;
    const n = this.roster.length;
    let changed = false;
    if (m.status === "waiting" && n >= MIN_PLAYERS) {
      this.match = { id: crypto.randomUUID().slice(0, 8), status: "live", mapId: this.wantsShipment() ? "shipment" : m.mapId === "shipment" ? "exoplanet" : m.mapId, endsAt: now + TUNING.MATCH_TIME * 1000, nextAt: 0, winners: [], reason: "" };
      changed = true;
    } else if (m.status === "live") {
      const live = g.fighters.filter((f) => !f.remote || this.roster.some((r) => r.id === f.netId));
      const top = Math.max(0, ...live.map((f) => f.kills));
      const timeUp = now >= m.endsAt;
      if (top >= TUNING.KILLS_TO_WIN || timeUp) {
        this.match = { ...m, status: "ended", nextAt: now + NEXT_MATCH_DELAY, reason: timeUp ? "Time limit" : "Kill limit reached",
          winners: live.filter((f) => f.kills === top).map((f) => f.name) };
        changed = true;
      } else if (n < MIN_PLAYERS) { this.match = { ...m, status: "waiting" }; changed = true; }
    } else if (m.status === "ended" && now >= m.nextAt) {
      this.match = { ...m, status: "waiting", mapId: this.votedMap() }; // next tick starts a new one if enough players
      changed = true;
    }
    if (changed || now - this.lastCoord > 2000) {
      this.lastCoord = now;
      const w = this.wire();
      this.adoptMatch(w);
      this.send("match", { ...w, coordinator: this.myId });
    }
  }

  private tick() {
    const now = Date.now(), g = this.getGame();
    for (const ev of g.outbox.splice(0)) {
      if (ev.type === "hit") this.send("hit", { round: this.match.id, from: this.myId, target: ev.target, dmg: ev.dmg });
      else if (ev.type === "push") this.send("push", { round: this.match.id, from: this.myId, target: ev.target, x: ev.x, y: ev.y, z: ev.z });
      else {
        this.send("death", { round: this.match.id, from: this.myId, killer: ev.killer, weapon: ev.weapon });
        if (this.uid && this.match.status === "live") this.reportDeath(ev.killer, ev.dmg ?? {});
      }
    }
    if (this.isCoordinator) this.coordinate(now);
    const interval = 1000 / tickHz(Math.max(1, this.roster.length));
    if (!document.hidden && now - this.lastState >= interval) {
      this.lastState = now;
      const me = g.fighters[0]!, q = (v: number) => Math.round(v * 100) / 100;
      this.send("state", {
        round: this.match.id, id: this.myId, n: this.name, x: q(me.pos.x), y: q(me.pos.y), z: q(me.pos.z),
        yaw: q(me.yaw), pitch: q(me.pitch), alive: me.alive, k: me.kills, d: me.deaths, w: me.weapon, sliding: me.sliding, s: me.skin, u: this.uid ?? undefined, ck: isCloaked(g, me) || undefined, fm: this.forceShipment ? "shipment" : undefined,
        tt: me.titanId, sc: me.shots, jc: me.jumps, dj: me.dblJumps, it: me.inTitan || undefined, tm: me.inTitan && me.titanMode || undefined, tb: me.inTitan && me.titanBlocking || undefined, ta: me.inTitan && me.titanAbilityUntil > g.time ? q(me.titanAbilityUntil - g.time) : undefined, eb: embarking(g, me) ? q(me.embarkAt + TUNING.TITAN_EMBARK_TIME - g.time) : undefined, ro: me.rodeo !== null || undefined,
        ...(me.titan ? { tx: q(me.titan.pos.x), ty: q(me.titan.pos.y), tz: q(me.titan.pos.z), tyaw: q(me.titan.yaw), th: Math.round(me.titan.hp), td: q(Math.max(0, me.titan.landAt - g.time)), dm: me.titan.doomed || undefined } : {}),
      });
    }
    if (this.isPublic && this.isCoordinator && now - this.lastBeat > 4000) {
      this.lastBeat = now;
      void supabase.rpc("lobby_heartbeat", { _code: this.code, _players: this.roster.length, _map: this.match.mapId, _status: this.match.status,
        _remaining: Math.round(Math.max(0, this.match.endsAt - now) / 1000) });
    }
  }

  /** Cast or change this player's vote for the next map. */
  vote(map: MapId) {
    if (this.match.status !== "ended") return;
    this.myVote = map; this.votes[this.myId] = map;
    this.send("vote", { round: this.match.id, from: this.myId, map });
  }
  /** Only votes from players still in the room count. */
  votedMap() {
    const live = Object.fromEntries(Object.entries(this.votes).filter(([id]) => this.roster.some((r) => r.id === id)));
    return tallyMapVotes(live, this.match.mapId);
  }

  private wantsShipment() { return this.forceShipment || this.roster.some((r) => this.forced[r.id]); }

  get matchKey() { return `${this.code}:${this.match.id}`; }

  /** The victim reports its own death so the backend can credit kills, assists and damage to others. */
  private reportDeath(killerNetId: string | null, dmg: Record<string, number>) {
    const g = this.getGame(), uidOf = (netId: string) => g.fighters.find((f) => f.netId === netId)?.uid;
    const byUid: Record<string, number> = {};
    for (const [netId, amt] of Object.entries(dmg)) { const u = uidOf(netId); if (u) byUid[u] = (byUid[u] ?? 0) + Math.round(amt); }
    const killer = killerNetId ? uidOf(killerNetId) ?? null : null;
    void supabase.rpc("report_death", { _match: this.matchKey, _killer: killer as string, _damage: byUid });
  }

  /** Asks the backend to verify and pay the win bonus for the current match. */
  async claimWin() {
    if (!this.uid) return false;
    const { data } = await supabase.rpc("claim_win", { _match: this.matchKey });
    return data === true;
  }

  close() {
    clearInterval(this.loop);
    void supabase.removeChannel(this.channel);
  }
}

export { WEAPONS };
