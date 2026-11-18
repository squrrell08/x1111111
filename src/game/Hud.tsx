// Titanfall-style HUDs for pilots and titans. Pure presentation: reads the simulation, never writes it.
import { LOADOUT_SLOTS, TUNING, WEAPONS, lockedOn, titanById, titanWeapon, weaponStats, canEmbark, titanAbilityActive, type Game, type Fighter, type Gadget } from "./sim";
import { keyLabel, type Binds } from "./bindings";
import { GadgetIcon, WeaponIcon, TitanGlyph, DashIcon, EjectIcon, TitanAbilityIcon, TitanAbility2Icon } from "./HudIcons";

export const GADGET_NAMES: Record<Gadget, string> = { grapple: "Grapple", stim: "Stim", cloak: "Cloak", scanner: "Pulse Scanner", impulse: "Impulse Nade", none: "None" };

type Common = { g: Game; p: Fighter; binds: Binds; timerText: string; leader: Fighter; lobbyText?: string | undefined };

/** Ring gauge: an arc filled to `pct` with optional content in the middle. */
function Ring({ pct, size = 112, children, label }: { pct: number; size?: number; children?: React.ReactNode; label?: string }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r, arc = 0.78; // open at the bottom-right like the reference
  const fill = Math.max(0, Math.min(1, pct / 100));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} aria-label={label}>
      <svg className="absolute inset-0 -rotate-[200deg]" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-hud/20" strokeWidth={7} strokeDasharray={`${c * arc} ${c}`} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-hud-accent" strokeWidth={7} strokeDasharray={`${c * arc * fill} ${c}`} />
      </svg>
      {children}
    </div>
  );
}

function Ability({ children, keyName, cooldown, active, label }: { children: React.ReactNode; keyName: string; cooldown?: number; active?: boolean; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1" aria-label={label}>
      <div className={`relative grid h-12 w-12 place-items-center border ${active ? "border-hud-accent bg-hud-accent/25 text-hud" : cooldown ? "border-hud/20 bg-hud-panel/60 text-hud/40" : "border-hud/50 bg-hud-panel/60 text-hud"}`}>
        {children}
        {!!cooldown && <span className="absolute inset-0 grid place-items-center font-display text-lg text-hud">{cooldown}</span>}
      </div>
      <span className="min-w-6 border border-hud/40 bg-hud-panel/70 px-1 text-center text-[10px] uppercase text-hud">{keyName}</span>
    </div>
  );
}

function TopBar({ g, p, timerText, leader, lobbyText }: Omit<Common, "binds">) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 text-center font-display text-hud">
      <div className="flex items-stretch whitespace-nowrap">
        <div className="hud-skew-l bg-hud-panel/70 px-5 py-1 text-xl">YOU <b className="text-hud-accent">{p.kills}</b></div>
        <div className="bg-hud-panel/85 px-6 py-1 text-2xl tracking-wider">{timerText}</div>
        <div className="hud-skew-r bg-hud-panel/70 px-5 py-1 text-xl">{leader === p ? "LEAD" : leader.name.slice(0, 12)} <b className="text-hud-warn">{leader.kills}</b></div>
      </div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-hud/70">First to {TUNING.KILLS_TO_WIN}{lobbyText ? ` · ${lobbyText}` : ""}</div>
    </div>
  );
}

function Feed({ g, p }: { g: Game; p: Fighter }) {
  return <div className="pointer-events-none absolute right-2 top-24 space-y-1 text-right font-display text-xs uppercase sm:right-4 sm:top-4 sm:text-sm">
    {g.feed.slice(-5).map((f, i) => {
      const fade = Math.max(0, Math.min(1, 5 - (g.time - f.t)));
      const mine = f.killer === p.name || f.victim === p.name;
      return <div key={`${f.t}-${i}`} style={{ opacity: fade }} className={`hud-skew-r flex items-center justify-end gap-2 px-3 py-0.5 animate-in slide-in-from-right-4 fade-in duration-200 ${mine ? "bg-hud-panel/85 border-r-2 border-hud-accent" : "bg-hud-panel/55"}`}>
        {f.killer ? <>
          <span className={f.killer === p.name ? "text-hud-accent" : "text-hud"}>{f.killer}</span>
          <span className="text-[10px] tracking-wider text-hud/60">[{f.weapon}]</span>
          <span className={f.victim === p.name ? "text-hud-accent" : "text-hud-warn"}>{f.victim}</span>
        </> : <span className="text-hud/80">{f.text}</span>}
      </div>;
    })}
  </div>;
}

/** Charge Rifle meter, Archer lock brackets and rodeo progress around the crosshair. */
function PilotCombat({ g, p, binds }: { g: Game; p: Fighter; binds: Binds }) {
  const w = WEAPONS[p.weapon];
  const charge = p.chargeStart ? Math.min(1, (g.time - p.chargeStart) / TUNING.CHARGE_TIME) : 0;
  const lock = w?.lock ? p.lockProgress : 0, gap = 70 - lock * 46;
  const target = p.lockTarget !== null ? g.fighters.find((f) => f.id === p.lockTarget) : undefined;
  const rodeo = p.rodeo !== null ? Math.min(1, (g.time - p.rodeoAt) / TUNING.RODEO_TIME) : 0;
  return <>
    {charge > 0 && <div className="pointer-events-none absolute left-1/2 top-[54%] w-40 -translate-x-1/2 font-display text-hud" aria-label="Charge">
      <div className="h-1.5 border border-hud/60 bg-hud-panel/60"><div className={`h-full ${charge >= 1 ? "bg-hud-warn" : "bg-hud-accent"}`} style={{ width: `${charge * 100}%` }} /></div>
      <div className="mt-0.5 text-center text-[10px] uppercase tracking-[0.3em]">Charging</div>
    </div>}
    {w?.lock && target && <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display" aria-label="Lock-on">
      <svg width="160" height="160" viewBox="-80 -80 160 160" className={lock >= 1 ? "text-hud-warn" : "text-hud-accent"} aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <path d={`M${-gap} ${-gap + 14} V${-gap} H${-gap + 14}`} /><path d={`M${gap} ${-gap + 14} V${-gap} H${gap - 14}`} />
          <path d={`M${-gap} ${gap - 14} V${gap} H${-gap + 14}`} /><path d={`M${gap} ${gap - 14} V${gap} H${gap - 14}`} />
        </g>
      </svg>
      <div className={`-mt-6 text-center text-xs uppercase tracking-[0.3em] ${lock >= 1 ? "text-hud-warn" : "text-hud"}`}>{lock >= 1 ? "Locked" : "Locking"}</div>
    </div>}
    {w?.lock && !target && <div className="pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 font-display text-[10px] uppercase tracking-[0.3em] text-hud/70">Aim at a titan to lock</div>}
    {rodeo > 0 && <div className="pointer-events-none absolute left-1/2 top-[38%] w-64 -translate-x-1/2 text-center font-display text-hud" aria-label="Rodeo">
      <div className="text-lg uppercase tracking-[0.3em] text-hud-warn">Rodeo</div>
      <div className="mt-1 h-2 border border-hud/60 bg-hud-panel/60"><div className="h-full bg-hud-warn" style={{ width: `${rodeo * 100}%` }} /></div>
      <div className="mt-1 text-[10px] uppercase tracking-widest text-hud/80">Ripping hatch · {keyLabel(binds.jump)} to bail</div>
    </div>}
  </>;
}

/** Centre-screen confirmation when the local player gets a kill, like "KILLED name" in Titanfall 2. */
function KillBanner({ g, p }: { g: Game; p: Fighter }) {
  const k = [...g.feed].reverse().find((f) => f.killer === p.name && f.victim !== p.name && g.time - f.t < 2.5);
  if (!k) return null;
  const age = g.time - k.t, fade = Math.min(1, (2.5 - age) * 2);
  return <div key={k.t} style={{ opacity: fade }} className="pointer-events-none absolute left-1/2 top-[58%] -translate-x-1/2 whitespace-nowrap font-display uppercase animate-in zoom-in-125 fade-in duration-150">
    <span className="mr-2 text-sm tracking-[0.2em] text-hud/80">Killed</span>
    <span className="text-2xl tracking-wide text-hud-warn drop-shadow">{k.victim}</span>
  </div>;
}

export function PilotHud({ g, p, binds, timerText, leader, lobbyText }: Common) {
  const w = WEAPONS[p.weapon]!, stats = weaponStats(p, p.weapon);
  const speed = Math.hypot(p.vel.x, p.vel.z);
  const gadgetActive = g.time < p.stimUntil || g.time < p.cloakUntil || g.time < p.scanUntil || !!p.grapple;
  const cd = Math.ceil(Math.max(0, (p.gadget === "grapple" ? p.grappleReadyAt : p.stimReadyAt) - g.time));
  const titanReady = p.titanMeter >= 100 && !p.titan;
  const titanText = p.titan ? (g.time < p.titan.landAt ? `Titanfall ${Math.ceil(p.titan.landAt - g.time)}s` : canEmbark(g, p) ? `${keyLabel(binds.titan)} · Embark` : `${Math.round(Math.hypot(p.pos.x - p.titan.pos.x, p.pos.z - p.titan.pos.z))} m`)
    : titanReady ? `${keyLabel(binds.titan)} · Titanfall` : `${Math.floor(p.titanMeter)}%`;
  return (
    <>
      <TopBar g={g} p={p} timerText={timerText} leader={leader} lobbyText={lobbyText} />
      <Feed g={g} p={p} /><KillBanner g={g} p={p} /><PilotCombat g={g} p={p} binds={binds} />
      {/* bottom left: titan meter ring, gadget, health */}
      <div className="pointer-events-none absolute bottom-5 left-5 flex items-end gap-4 font-display text-hud">
        <div className="flex flex-col items-center" aria-label="Titan status">
          <Ring pct={p.titan ? 100 : p.titanMeter} label="Titan meter"><div className={titanReady || p.titan ? "text-hud-warn" : "text-hud"}><TitanGlyph size={44} /></div></Ring>
          <div className={`-mt-3 text-sm uppercase ${titanReady ? "animate-pulse text-hud-warn" : ""}`}>{titanText}</div>
        </div>
        <div className="mb-6 flex flex-col gap-3">
          <div className="flex gap-3" aria-label="Gadget status">
            {p.gadget !== "none" && <Ability label={GADGET_NAMES[p.gadget]} keyName={keyLabel(binds.grapple)} cooldown={gadgetActive ? 0 : cd} active={gadgetActive}><GadgetIcon gadget={p.gadget} /></Ability>}
          </div>
          <div className="w-44" aria-label="Health">
            <div className="flex justify-between text-[10px] uppercase tracking-widest text-hud/70"><span>{p.sliding ? "Slide" : p.wallNormal ? "Wall-run" : p.grounded ? (p.sprinting ? "Sprint" : "") : "Air"}</span><span>{speed.toFixed(0)} m/s</span></div>
            <div className="mt-0.5 flex h-2 gap-0.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex-1 bg-hud/15"><div className={`h-full ${p.hp < 35 ? "bg-hud-warn" : "bg-hud"}`} style={{ width: `${Math.max(0, Math.min(1, (p.hp - i * 20) / 20)) * 100}%` }} /></div>)}</div>
          </div>
        </div>
      </div>
      {/* bottom right: weapon silhouette and ammo */}
      <div className="pointer-events-none absolute bottom-5 right-6 flex flex-col items-end font-display text-hud">
        <div className="flex items-end gap-4">
          <div className="flex flex-col items-end">
            <WeaponIcon id={p.weapon} width={130} />
            <div className="text-xs uppercase tracking-widest text-hud/80">{w.name}</div>
          </div>
          <div className="text-6xl leading-none">{w.melee ? "—" : p.reloadUntil ? <span className="text-hud/40">··</span> : p.ammo[p.weapon] ?? 0}</div>
          {!w.melee && <div className="mb-1 text-lg text-hud/60">/{stats?.mag ?? w.mag}</div>}
        </div>
        <div className="mt-2 flex gap-2" aria-label="Equipped weapons">
          {LOADOUT_SLOTS.map((slot, i) => { const on = p.weapon === p.loadout[slot]; return <div key={slot} className={`flex items-center gap-1 border-b-2 px-1 ${on ? "border-hud-accent text-hud" : "border-transparent text-hud/40"}`}>
            <span className="text-[10px]">{i + 1}</span><WeaponIcon id={p.loadout[slot]} width={54} /></div>; })}
        </div>
      </div>
    </>
  );
}

/** Cockpit HUD after the reference screenshot: framed visor, segmented hull bar, bracket reticle, dash ring and ability row. */
export function TitanHud({ g, p, binds, timerText, leader, lobbyText, introAt }: Common & { introAt: number }) {
  const spec = titanById(p.titanId), tw = titanWeapon(p), doomed = !!p.titan?.doomed, hull = p.titan ? p.titan.hp / (doomed ? TUNING.TITAN_DOOM_HP : spec.hp) : 0;
  const warn = lockedOn(g, p);
  const dashPct = p.titanDash / TUNING.TITAN_DASH_CHARGES * 100;
  const showIntro = g.time - introAt < 5;
  return (
    <>
      {/* cockpit frame */}
      <div className="titan-cockpit pointer-events-none absolute inset-0" />
      <svg className="pointer-events-none absolute inset-0 h-full w-full text-hud" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden>
        <polyline points="250,230 230,330 240,560 320,640" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <polyline points="750,230 770,330 760,560 680,640" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1="250" y1="230" x2="750" y2="230" stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <TopBar g={g} p={p} timerText={timerText} leader={leader} lobbyText={lobbyText} />
      <Feed g={g} p={p} /><KillBanner g={g} p={p} />
      {/* segmented hull bar */}
      <div className="pointer-events-none absolute left-1/2 top-[17%] w-[34vw] min-w-72 -translate-x-1/2" aria-label="Titan hull">
        <div className="flex justify-between font-display text-xs uppercase tracking-[0.3em] text-hud/80"><span>{spec.name}</span><span>{Math.ceil(p.titan?.hp ?? 0)}</span></div>
        <div className="hud-bar mt-1 flex h-4 gap-[3px] border border-hud/70 bg-hud-panel/60 p-[2px]">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex-1 bg-hud/10"><div className={`h-full ${doomed ? "hud-doom-stripes" : hull < 0.25 ? "bg-hud-warn" : "bg-hud-accent"}`} style={{ width: `${Math.max(0, Math.min(1, hull * 5 - i)) * 100}%` }} /></div>)}
        </div>
        {doomed && <div className="mt-2 animate-pulse text-center font-display text-lg uppercase tracking-[0.3em] text-hud-warn">Doomed · {keyLabel(binds.titan)} to eject</div>}
        {warn && <div className="mt-2 animate-pulse text-center font-display text-sm uppercase tracking-[0.3em] text-hud-warn">⚠ Missile lock</div>}
      </div>
      {/* reticle */}
      <svg className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-hud" width="260" height="70" viewBox="0 0 260 70" aria-hidden>
        <g fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M112 22 A20 20 0 0 1 124 15" /><path d="M136 15 A20 20 0 0 1 148 22" /><path d="M148 48 A20 20 0 0 1 136 55" /><path d="M124 55 A20 20 0 0 1 112 48" />
          <path d="M20 35 H100 M20 35 v6 M40 35 v4 M60 35 v4 M80 35 v4" /><path d="M160 35 H240 M240 35 v6 M220 35 v4 M200 35 v4 M180 35 v4" />
        </g>
        <circle cx="130" cy="35" r="2" fill="currentColor" />
      </svg>
      {showIntro && <div className="pointer-events-none absolute left-[22%] top-[66%] font-sans text-hud">
        <div className="text-xl">{tw.name}</div>
        <div className="my-1 h-px w-[30vw] bg-hud/60" />
        <div className="text-base">{p.titanMode && p.titanId === "ronin" ? spec.ability2.desc : spec.desc}</div>
      </div>}
      {/* bottom: dash ring + ability row + weapon */}
      <div className="pointer-events-none absolute bottom-5 left-5 flex items-end gap-5 font-display text-hud">
        <div className="flex flex-col items-center" aria-label="Dash charges">
          <Ring pct={dashPct} size={120}><TitanGlyph size={46} /></Ring>
          <div className="-mt-3 text-sm">{Math.round(hull * 100)}%</div>
        </div>
        <div className="mb-4 flex items-end gap-4">
          <Ability label={`Dash ${Math.floor(p.titanDash)}/${TUNING.TITAN_DASH_CHARGES}`} keyName={keyLabel(binds.jump)} cooldown={p.titanDash < 1 ? Math.ceil((1 - p.titanDash) * TUNING.TITAN_DASH_RECHARGE) : 0}><DashIcon /></Ability>
          <Ability label={spec.ability.name} keyName={keyLabel(binds.grapple)} active={titanAbilityActive(g, p)} cooldown={titanAbilityActive(g, p) ? 0 : Math.max(0, Math.ceil(p.titanAbilityReadyAt - g.time))}><TitanAbilityIcon titan={spec.id} /></Ability>
          <Ability label={spec.ability2.name + (p.titanId === "ion" ? ` ${Math.round(p.titanEnergy * 100)}%` : "")} keyName={keyLabel(binds.ability2)} active={p.titanMode}><TitanAbility2Icon titan={spec.id} /></Ability>
          <Ability label={doomed ? "Eject" : "Disembark"} active={doomed} keyName={keyLabel(binds.titan)}><EjectIcon /></Ability>
          <div className="flex flex-col items-center gap-1">
            <WeaponIcon cls={tw.cls} width={120} />
            <span className="text-[10px] uppercase tracking-widest text-hud/70">{tw.name}</span>
          </div>
          <div className="mb-4 text-4xl">{p.titanMode && p.titanId === "ronin" ? <span className="text-xl">{p.titanBlocking ? "BLOCK" : "SWORD"}</span> : p.titanMode && p.titanId === "ion" ? <span className="text-xl">{Math.round(p.titanEnergy * 100)}%</span> : p.titanReloadUntil ? <span className="text-hud/40">··</span> : p.titanAmmo}</div>
        </div>
      </div>
    </>
  );
}
