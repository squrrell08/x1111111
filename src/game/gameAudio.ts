// Turns simulation state changes into sounds. Reads the game only; never changes it.
import * as S from "./sound";
import { WEAPONS, titanWeapon, type Game, type Fighter } from "./sim";

type Prev = { nextShot: number; titanNextShot: number; titanDash: number; jumpsLeft: number; grounded: boolean; alive: boolean; reload: number; landAt: number; ability: number; step: number; gadgetReady: number; stim: number };
export function createAudioWatcher() {
  const prev = new Map<number, Prev>();
  const heard = new WeakSet<object>();
  let hitAt = -1, dmgAt = -1, kills = 0;
  return (g: Game) => {
    const me = g.fighters[0]!;
    g.fighters.forEach((f: Fighter) => {
      const d = f === me ? 0 : Math.hypot(f.pos.x - me.pos.x, f.pos.y - me.pos.y, f.pos.z - me.pos.z);
      const p = prev.get(f.id);
      const now: Prev = { nextShot: f.nextShot, titanNextShot: f.titanNextShot, titanDash: f.titanDash, jumpsLeft: f.jumpsLeft, grounded: f.grounded, alive: f.alive, reload: f.reloadUntil, landAt: f.titan?.landAt ?? -1, ability: f.titanAbilityReadyAt, step: p?.step ?? 0, gadgetReady: f.stimReadyAt, stim: f.grappleReadyAt };
      if (p) {
        if (f.nextShot > p.nextShot && !f.inTitan) S.shot(WEAPONS[f.weapon]?.cls ?? "", d);
        if (f.titanNextShot > p.titanNextShot && f.inTitan) S.titanShot(titanWeapon(f).cls, d);
        if (f.titanAbilityReadyAt > p.ability && d < 80) (f.titanId === "ion" ? S.laser : f.titanId === "legion" ? S.shield : S.phase)();
        if (f === me) {
          if (f.inTitan && f.titanDash < p.titanDash - 0.5) S.dash();
          if (!f.inTitan && f.jumpsLeft < p.jumpsLeft) S.jump();
          if (f.reloadUntil && !p.reload) S.reload();
          if (f.stimReadyAt > p.gadgetReady || f.grappleReadyAt > p.stim) S.gadget();
          if (!f.alive && p.alive) S.death();
          // footsteps from horizontal speed while grounded
          const v = Math.hypot(f.vel.x, f.vel.z);
          if (f.grounded && f.alive && v > 2) { now.step = p.step + v * (1 / 60); if (now.step > (f.inTitan ? 3.2 : 2.4)) { now.step = 0; S.footstep(f.inTitan); } }
        }
        if (f.titan && now.landAt > 0 && p.landAt > 0 && g.time >= now.landAt && p.landAt > g.time - 0.1 && !(heard.has(f.titan))) { heard.add(f.titan); S.titanfall(d); }
      }
      prev.set(f.id, now);
    });
    for (const e of g.explosions) if (!heard.has(e)) { heard.add(e); S.explosion(Math.hypot(e.pos.x - me.pos.x, e.pos.y - me.pos.y, e.pos.z - me.pos.z)); }
    if (g.hitMarkerAt !== hitAt && g.hitMarkerAt > 0) { hitAt = g.hitMarkerAt; S.hit(me.kills > kills); }
    kills = me.kills;
    if (g.damageAt !== dmgAt && g.damageAt > 0) { dmgAt = g.damageAt; S.hurt(); }
  };
}
