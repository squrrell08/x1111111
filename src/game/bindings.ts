export const ACTIONS = [
  ["forward", "Move forward"], ["back", "Move back"], ["left", "Strafe left"], ["right", "Strafe right"],
  ["jump", "Jump"], ["slide", "Slide"], ["grapple", "Use gadget"], ["reload", "Reload"],
  ["slot1", "Primary"], ["slot2", "Secondary"], ["slot3", "Anti-titan"], ["slot4", "Melee"], ["scoreboard", "Scoreboard"],
  ["aim", "Aim"], ["shoot", "Shoot"], ["sprint", "Sprint"], ["titan", "Titan (call / board)"], ["ability2", "Titan ability 2 (toggle)"],
] as const;
export type Action = (typeof ACTIONS)[number][0];
export type Binds = Record<Action, string>;
export const DEFAULT_BINDS: Binds = { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", jump: "Space", slide: "ControlLeft",
  grapple: "KeyQ", reload: "KeyR", slot1: "Digit1", slot2: "Digit2", slot3: "Digit3", slot4: "Digit4", scoreboard: "Tab", aim: "Mouse2", shoot: "Mouse0", sprint: "ShiftLeft", titan: "KeyV", ability2: "KeyE" };
export function swapBinding(binds: Binds, action: Action, code: string): Binds {
  const next = { ...binds };
  const clash = ACTIONS.find(([other]) => other !== action && next[other] === code)?.[0];
  if (clash) next[clash] = next[action];
  next[action] = code;
  return next;
}
export function actionHeld(binds: Binds, held: ReadonlySet<string>, action: Action) { return held.has(binds[action]); }
const MOUSE_LABELS: Record<string, string> = { Mouse0: "Mouse L", Mouse1: "Mouse M", Mouse2: "Mouse R", Mouse3: "Mouse 4", Mouse4: "Mouse 5" };
export const keyLabel = (code: string) => (MOUSE_LABELS[code]
  ?? code.replace(/^Key/, "").replace(/^Digit/, "").replace(/Left$|Right$/, (m) => ` ${m[0]}`).replace(/^Control/, "Ctrl"));