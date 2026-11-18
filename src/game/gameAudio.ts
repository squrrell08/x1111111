// Turns simulation state changes into sounds. Reads the game only; never changes it.
import * as S from "./sound";
import { TUNING, WEAPONS, lockedOn, titanById, titanWeapon, type Game, type Fighter } from "./sim";

type Prev = { shots: number; jumps: number; dbl: number; x: number; y: number; z: number; t: number; nextShot: number; titanNextShot: number; titanDash: number; jumpsLeft: number; grounded: boolean; alive: boolean; reload: number; landAt: number; ability: number; step: number; gadgetReady: number; stim: number };
export function createAudioWatcher() {
  const prev = new Map<number, Prev>();
  const heard = new WeakSet<object>();
  let hitAt = -1, dmgAt = -1, kills = 0, lastHitT = -1, warnAt = -1;
  const mine = { charge: 0, lock: 0, rodeo: null as number | null, hadTitan: false, doomed: false, inTitan: false, autoShot: new Map<number, number>(), mantles: new Map<number, number>() };
  return (g: Game) => {
    const me = g.fighters[0]!;
    g.fighters.forEach((f: Fighter) => {
      const d = f === me ? 0 : Math.hypot(f.pos.x - me.pos.x, f.pos.y - me.pos.y, f.pos.z - me.pos.z);
      const p = prev.get(f.id);
      const now: Prev = { shots: f.shots, jumps: f.jumps, dbl: f.dblJumps, x: f.pos.x, y: f.pos.y, z: f.pos.z, t: g.time, nextShot: f.nextShot, titanNextShot: f.titanNextShot, titanDash: f.titanDash, jumpsLeft: f.jumpsLeft, grounded: f.grounded, alive: f.alive, reload: f.reloadUntil, landAt: f.titan?.landAt ?? -1, ability: f.titanAbilityReadyAt, step: p?.step ?? 0, gadgetReady: f.stimReadyAt, stim: f.grappleReadyAt };
      if (p) {
        if (f.shots > p.shots && d < 150) { if (f.inTitan) S.titanShot(titanWeapon(f).cls, d); else S.shot(WEAPONS[f.weapon]?.cls ?? "", d); }
        if (f.alive && !f.inTitan && d < 40) { if (f.dblJumps > p.dbl) S.doubleJump(d); else if (f.jumps > p.jumps) S.jump(d); }
        // footsteps from ground speed (position delta so remote players work too)
        const dt = g.time - p.t, v = dt > 0 ? Math.hypot(f.pos.x - p.x, f.pos.z - p.z) / dt : 0;
        const onGround = f.remote ? dt > 0 && Math.abs(f.pos.y - p.y) / dt < 1.5 : f.grounded;
        if (onGround && f.alive && v > 2 && v < 40 && d < 35) {
          now.step = p.step + v * dt; if (now.step > (f.inTitan ? 3.2 : 2.4)) { now.step = 0; S.footstep(f.inTitan, d); }
        }
        if (f.titanAbilityReadyAt > p.ability && d < 80) (f.titanId === "ion" ? S.laser : f.titanId === "legion" ? S.shield : S.phase)();
        if (f === me) {
          if (f.inTitan && f.titanDash < p.titanDash - 0.5) S.dash();
          if (f.reloadUntil && !p.reload) S.reload();
          if (f.stimReadyAt > p.gadgetReady || f.grappleReadyAt > p.stim) S.gadget();
          if (!f.alive && p.alive) S.death();
        }
        if (f.titan && now.landAt > 0 && p.landAt > 0 && g.time >= now.landAt && p.landAt > g.time - 0.1 && !(heard.has(f.titan))) { heard.add(f.titan); S.titanfall(d); }
      }
      prev.set(f.id, now);
    });
    // charge, lock-on and incoming-lock cues for the local player
    if (me.chargeStart && !mine.charge) S.charge(TUNING.CHARGE_TIME);
    mine.charge = me.chargeStart;
    if (me.lockProgress >= 1 && mine.lock < 1) S.lockTone();
    else if (me.lockProgress > 0 && Math.floor(me.lockProgress * 5) > Math.floor(mine.lock * 5)) S.lockBeep();
    mine.lock = me.lockProgress;
    if (me.inTitan && lockedOn(g, me) && g.time - warnAt > 0.45) { warnAt = g.time; S.lockWarning(); }
    if (me.rodeo !== null && mine.rodeo === null) S.rodeoClimb();
    if (me.rodeo === null && mine.rodeo !== null && me.vel.y > 10) S.rodeoRip();
    mine.rodeo = me.rodeo;
    if (me.titan && !mine.hadTitan) S.titanVoice("Titanfall inbound. Stand by.");
    mine.hadTitan = !!me.titan;
    if (me.titan?.doomed && !mine.doomed) { S.doomAlarm(); S.titanVoice("Warning. Hull critical. Eject, eject."); }
    mine.doomed = !!me.titan?.doomed;
    if (me.inTitan !== mine.inTitan) { S.setCockpit(me.inTitan); if (me.inTitan) S.titanVoice(`${titanById(me.titanId).name} online. Engaging hostiles.`); }
    mine.inTitan = me.inTitan;
    g.fighters.forEach((f) => {
      const d = Math.hypot(f.pos.x - me.pos.x, f.pos.y - me.pos.y, f.pos.z - me.pos.z);
      const pm = mine.mantles.get(f.id); if (pm !== undefined && f.mantles > pm && d < 30) S.mantle(f === me ? 0 : d); mine.mantles.set(f.id, f.mantles);
      const t = f.titan, ns = t?.nextShot ?? 0, ps = mine.autoShot.get(f.id) ?? 0;
      if (t && !f.inTitan && ns > ps && mine.autoShot.has(f.id)) { const td = Math.hypot(t.pos.x - me.pos.x, t.pos.y - me.pos.y, t.pos.z - me.pos.z); if (td < 120) S.titanShot(titanById(f.titanId).weapon.cls, td); }
      mine.autoShot.set(f.id, ns || ps);
    });
    if (g.lastHit.t !== lastHitT && g.lastHit.t > 0) { lastHitT = g.lastHit.t; if (g.lastHit.kind === "head") S.headshot(); else if (g.lastHit.kind === "titan") S.armorCrack(); }
    for (const e of g.explosions) if (!heard.has(e)) { heard.add(e); S.explosion(Math.hypot(e.pos.x - me.pos.x, e.pos.y - me.pos.y, e.pos.z - me.pos.z)); }
    if (g.hitMarkerAt !== hitAt && g.hitMarkerAt > 0) { hitAt = g.hitMarkerAt; S.hit(me.kills > kills); }
    kills = me.kills;
    if (g.damageAt !== dmgAt && g.damageAt > 0) { dmgAt = g.damageAt; S.hurt(); }
  };
}
