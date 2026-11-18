<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Game rules live in `src/game/sim.ts` (plain TS, no React/three); `GameView.tsx` only renders and feeds input — keeps physics testable and tweakable via `TUNING`.
- Fixed weapon recoil sequences and recovery live in the pure `src/game/recoil.ts` module; simulation shot direction and scene camera share the same angular offsets so mouse compensation affects real hits.
- Online play (`src/game/net.ts`) is client-authoritative over Cloud realtime: shooter decides hits, each client owns its deaths, lowest presence id runs the match clock; lobby status goes only through `lobby_heartbeat`/`list_lobbies` RPCs (rooms table has no client access) — no game server exists on the platform.
- Stance and melee rules stay in the pure simulation; broadcast stance with player snapshots so remote rendering and hitboxes agree.
- Loadout eligibility and equipped-slot restrictions live in the pure simulation; input maps slot keys to weapon IDs so online snapshots retain stable weapon IDs.
- Append weapons without reordering IDs; projectile travel, swept collisions and cover-aware splash stay in the pure simulation and use existing shooter-owned hit events online.
- Per-weapon sight classification, aiming eligibility/FOV and self-blast jump tuning live in the simulation; the scene reads the bound aim action for zoom, sights and viewmodel alignment while self-blast velocity uses existing player snapshots online.
- Gadget eligibility, healing, cooldowns and movement caps stay in the pure simulation; Loadout selects the gadget, persisted separately from weapon slots, and supplies it to practice and online matches. The existing rebindable gadget input activates whichever gadget is equipped; cloak state rides player snapshots and impulse knockback on remote players is sent as a shooter-owned push event.
- Strip editor DOM source attributes from the game scene's transformed module; Three.js rejects dashed DOM attributes on its objects.
- Keyboard and mouse actions share held input codes and pure binding helpers in `src/game/bindings.ts`; rebinding swaps conflicts and retains saved controls as new actions are added.
- Arena rotation and round resets live in the pure simulation; online match announcements carry the map and snapshots carry the round ID so all clients switch together and ignore stale combat.
- WeaponModel holds shared lightweight procedural weapon geometry and reads CSS material tokens; first-person and remote weapons use the same visual definitions without changing simulation rules.
- Dev-only window.__game exposes state, map(id), weapon(id), finishRound() and sim(seconds) for reproducible arena and weapon checks; production never installs these hooks.
- Online play uses a fixed public lobby list (client `LOBBIES` is currently LOBBY1 only; the backend accepts LOBBY1-4); the coordinator reports population/map/status through `lobby_heartbeat`, the menu reads `list_lobbies`. Admin tools go through has_role-checked RPCs only.
- Account XP/levels and level-locked unlocks (skins, rail gun) live in pure `src/game/progression.ts`; the killer claims kill XP via `credit_kill` (live 2+ player lobby, rate-capped), `report_death` credits assist XP and re-checks unlocks in `save_player` so clients can't equip locked items.
- Weapon attachments live in pure `src/game/attachments.ts` and are applied via `weaponStats()` in the simulation; the backend `save_attachments` validates attachment slots, and `claim_win` credits win XP.
- Titan rules (meter, call-in, embark, hull damage, ejection) live in the pure simulation; titan state rides player snapshots and hull damage reuses shooter-owned hit events. Chosen chassis is saved with local settings, not the backend.
- HUDs live in `src/game/Hud.tsx` (pilot + titan, presentation only) with icons in `HudIcons.tsx`; titan/pilot models shared via `Models.tsx` so the lobby backdrop and in-game titans stay identical.
- Progression is switched off by treating every account as max level (client `profileFromRow` and backend `player_level()`); XP code is kept so leveling can return later.
- Account weapon eligibility uses verified `is_admin` results for presentation; a profile-write trigger checks protected roles for every saved loadout and attachment update so RPC callers cannot bypass restricted weapons.
- Sound is synthesized in `src/game/sound.ts` (Web Audio, no files); `gameAudio.ts` derives sounds from simulation state changes so the sim stays audio-free. Titan abilities live in the sim and ride snapshots as remaining active time.
- Charge/lock-on, mantle, knife lunge, rodeo, doomed hull and empty-titan guarding live in the pure simulation (tuned via `TUNING`); doomed rides snapshots as `dm`, rodeo and auto-titan damage reuse shooter-owned hit events so no new network messages are needed.
