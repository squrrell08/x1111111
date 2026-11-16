// Account leveling (pure). Level n needs n*100 XP to reach n+1; capped at 50.
export const XP_PER_KILL = 50;
export const XP_PER_ASSIST = 25;
export const XP_PER_WIN = 250;
export const MAX_LEVEL = 50;
export const RAILGUN = 10;
export const RAILGUN_LEVEL = 50;
export const xpToNext = (level: number) => level * 100;
/** Total XP needed to reach a level from 0. */
export const xpForLevel = (level: number) => 50 * level * (level - 1);
export function levelFromXp(xp: number) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}
export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  if (level >= MAX_LEVEL) return { level, into: 0, need: 0 };
  return { level, into: xp - xpForLevel(level), need: xpToNext(level) };
}
export const weaponUnlocked = (id: number, level: number) => id !== RAILGUN || level >= RAILGUN_LEVEL;
