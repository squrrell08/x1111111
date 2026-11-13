// Admin-only tools. Every action is re-checked by the backend, so hiding the tab is cosmetic.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { kdRatio } from "./account";

type Row = { id: string; username: string; display_name: string; coins: number; kills: number; deaths: number; assists: number; damage_dealt: number; created_at: string };

export function AdminPanel() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [coins, setCoins] = useState<Record<string, string>>({});
  const load = async () => {
    const { data, error } = await supabase.rpc("admin_players");
    if (error) setMsg("Couldn't load players."); else setRows(data as Row[]);
  };
  useEffect(() => { void load(); }, []);
  const act = async (p: PromiseLike<{ error: unknown }>, ok: string) => { const { error } = await p; setMsg(error ? "That didn't work." : ok); await load(); };
  const list = (rows ?? []).filter((r) => r.username.includes(q.toLowerCase()) || r.display_name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="max-w-4xl space-y-4">
      <h2 className="font-display text-3xl uppercase">Admin</h2>
      <div className="flex items-center gap-3">
        <input className="w-64 border border-input bg-card px-3 py-2" placeholder="Search players" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-sm text-muted-foreground">{rows?.length ?? 0} accounts</span>
        <button className="btn-ghost" onClick={() => void load()}>Refresh</button>
      </div>
      {msg && <p className="text-sm text-primary">{msg}</p>}
      <table className="w-full text-left text-sm" aria-label="Players">
        <thead className="text-xs uppercase text-muted-foreground"><tr><th className="py-1">Player</th><th>K</th><th>D</th><th>K/D</th><th>A</th><th>Dmg</th><th>GC</th><th /></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="py-2"><b>{r.display_name}</b> <span className="text-xs text-muted-foreground">@{r.username}</span></td>
              <td>{r.kills}</td><td>{r.deaths}</td><td>{kdRatio(r)}</td><td>{r.assists}</td><td>{r.damage_dealt}</td>
              <td><input aria-label={`Coins for ${r.username}`} className="w-24 border border-input bg-card px-2 py-1" inputMode="numeric"
                value={coins[r.id] ?? String(r.coins)} onChange={(e) => setCoins({ ...coins, [r.id]: e.target.value.replace(/\D/g, "") })} /></td>
              <td className="space-x-2 whitespace-nowrap text-right">
                <button className="btn-ghost" onClick={() => void act(supabase.rpc("admin_set_coins", { _id: r.id, _coins: Number(coins[r.id] ?? r.coins) }), `Saved coins for ${r.username}.`)}>Save GC</button>
                <button className="btn-ghost" onClick={() => { if (confirm(`Reset stats for ${r.username}?`)) void act(supabase.rpc("admin_reset_stats", { _id: r.id }), `Stats reset for ${r.username}.`); }}>Reset stats</button>
              </td>
            </tr>))}
        </tbody>
      </table>
    </div>
  );
}
