import { describe, expect, it } from "vitest";
import { actionHeld, DEFAULT_BINDS, swapBinding } from "./bindings";
describe("aim and shoot bindings", () => {
  it("defaults sprint to Shift and supports swapping it with another action", () => {
    expect(DEFAULT_BINDS.sprint).toBe("ShiftLeft");
    const binds = swapBinding(DEFAULT_BINDS, "sprint", "KeyQ");
    expect(binds.sprint).toBe("KeyQ"); expect(binds.grapple).toBe("ShiftLeft");
    expect(actionHeld(binds, new Set(["KeyQ"]), "sprint")).toBe(true);
  });
  it("defaults to right mouse aim and left mouse shoot", () => {
    expect(DEFAULT_BINDS.aim).toBe("Mouse2"); expect(DEFAULT_BINDS.shoot).toBe("Mouse0");
    expect(actionHeld(DEFAULT_BINDS, new Set(["Mouse2"]), "aim")).toBe(true);
    expect(actionHeld(DEFAULT_BINDS, new Set(["Mouse2"]), "shoot")).toBe(false);
  });
  it("accepts keyboard and mouse input and swaps conflicts without sharing an input", () => {
    let binds = swapBinding(DEFAULT_BINDS, "aim", "KeyF");
    binds = swapBinding(binds, "shoot", "KeyF");
    expect(binds.shoot).toBe("KeyF"); expect(binds.aim).toBe("Mouse0");
    expect(actionHeld(binds, new Set(["KeyF"]), "shoot")).toBe(true);
    expect(actionHeld(binds, new Set(["Mouse2"]), "aim")).toBe(false);
    expect(new Set(Object.values(binds)).size).toBe(Object.keys(binds).length);
  });
});