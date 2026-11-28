import { describe, expect, it, vi } from "vitest";
import type { Entity } from "../entity/entity";
import type { GrabDef } from "../entity/states";
import { heldAt, throwFoe, Throws } from "./throw";

/**
 * `Throws` names an `Entity` only as a type, so it runs in Node against two
 * stand-ins answering only what a throw asks, as `blow.test.ts` does.
 */

const GRAB: GrabDef = {
  at: { goku: [[24, 0], [22, 0], [-32, -32]] },
  launch: { frame: 20, damage: 40, reaction: "reel_down", vel: [-2.5, -8] },
};

function thrower(): Entity & { stateFrame: number; animStep: number } {
  const t = {
    name: "goku",
    x: 100,
    y: 200,
    facing: 1 as const,
    state: "throw",
    grab: GRAB as GrabDef | undefined,
    animation: "m9d",
    animStep: 0,
    stateFrame: 0,
    get placement() {
      return { x: t.x, y: t.y, facing: t.facing, scale: 2 };
    },
  };
  return t as unknown as Entity & { stateFrame: number; animStep: number };
}

function held(): Entity {
  return {
    name: "goku",
    x: 130,
    y: 200,
    // turned away, as after a jump over him: the hold turns him round
    facing: 1,
    throwable: true,
    hold: vi.fn(),
    release: vi.fn(),
    hurtBy: vi.fn(),
    tire: vi.fn(),
    health: 100,
    sound: vi.fn(),
  } as unknown as Entity;
}

describe("heldAt", () => {
  it("puts him at the step's offset toward the thrower's facing, the last one past the table's end", () => {
    const by = { x: 100, y: 200, facing: -1 as const, scale: 2 };
    expect(heldAt([[24, 0], [-32, -32]], 0, by)).toEqual({ x: 52, y: 200 });
    expect(heldAt([[24, 0], [-32, -32]], 5, by)).toEqual({ x: 164, y: 136 });
    expect(heldAt(undefined, 0, by)).toBeNull();
  });
});

describe("Throws", () => {
  it("makes him cry out on a grab's `cries` alone, not on the frames between", () => {
    const t = thrower();
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, cries: [6] };
    const h = held();
    const throws = new Throws();
    t.stateFrame = 6;
    throws.update(t, h);
    expect(h.sound).not.toHaveBeenCalled();
    t.stateFrame = 7;
    throws.update(t, h);
    expect(h.sound).toHaveBeenCalledWith("voice_hurt");
    t.stateFrame = 8;
    throws.update(t, h);
    expect(h.sound).toHaveBeenCalledTimes(1);
  });

  it("takes hold as the throw begins: his animation for this thrower and move, facing the thrower, at the first step", () => {
    const t = thrower();
    const h = held();
    new Throws().update(t, h);
    expect(h.hold).toHaveBeenCalledWith("m30_goku_9d");
    expect(h.facing).toBe(-1);
    expect([h.x, h.y]).toEqual([148, 200]);
  });

  it("takes the body a blow caught in any state, and in the air plays the held animation's _air", () => {
    const t = thrower();
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, at: {}, caught: true };
    const h = held();
    Object.assign(h, { throwable: false, y: 120, groundY: 200 });
    new Throws().update(t, h);
    expect(h.hold).toHaveBeenCalledWith("m30_goku_9d_air");
    expect([h.x, h.y]).toEqual([130, 120]);
  });

  it("turns his back on the thrower from `turnsAt` on, not before", () => {
    const t = thrower();
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, turnsAt: 8 };
    const h = held();
    const throws = new Throws();
    t.stateFrame = 8;
    throws.update(t, h);
    expect(h.facing).toBe(-1);
    t.stateFrame = 9;
    throws.update(t, h);
    expect(h.facing).toBe(1);
  });

  it("raises him a pixel a frame from `lift.from`, and stops at `lift.px`", () => {
    const t = thrower();
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, lift: { from: 5, px: 3 } };
    const h = held();
    const throws = new Throws();
    const heightAt = (frame: number) => {
      t.stateFrame = frame;
      throws.update(t, h);
      return h.y;
    };
    // in world px: the placement's scale is 2
    expect([5, 6, 7, 8, 9, 15].map(heightAt)).toEqual([200, 198, 196, 194, 194, 194]);
  });

  it("strikes him on a strike's frame only: the effect on him, by his name, turned, and not a sound", () => {
    const t = thrower();
    const h = held();
    Object.assign(h, { sound: vi.fn() });
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, strikes: [{ frame: 5, fx: "burst", at: { goku: [3, -48] } }] };
    const effect = vi.fn();
    const world = { effect, flash: vi.fn() };
    const throws = new Throws();
    t.stateFrame = 5;
    throws.update(t, h, world);
    expect(effect).not.toHaveBeenCalled();
    t.stateFrame = 6;
    throws.update(t, h, world);
    expect(h.sound).not.toHaveBeenCalled();
    expect(effect).toHaveBeenCalledWith("burst", h.x - h.facing * 3 * 2, h.y - 48 * 2);
    t.stateFrame = 7;
    throws.update(t, h, world);
    expect(effect).toHaveBeenCalledTimes(1);
  });

  it("passes a quiet launch on, so the reaction's own sound stays silent", () => {
    const t = thrower();
    Object.assign(t, { grab: { ...GRAB, launch: { ...GRAB.launch, quiet: true } } });
    const h = held();
    const throws = new Throws();
    throws.update(t, h);
    t.stateFrame = 21;
    throws.update(t, h);
    expect(h.release).toHaveBeenCalledWith("reel_down", [-2.5, -8], true);
  });

  it("holds a caught body on the floor in the plain animation, and no body at all without `caught` unless throwable", () => {
    const t = thrower();
    (t as unknown as { grab: GrabDef }).grab = { ...GRAB, at: {}, caught: true };
    const floor = held();
    Object.assign(floor, { throwable: false, y: 200, groundY: 200 });
    new Throws().update(t, floor);
    expect(floor.hold).toHaveBeenCalledWith("m30_goku_9d");
    const out = held();
    Object.assign(out, { throwable: false });
    new Throws().update(thrower(), out);
    expect(out.hold).not.toHaveBeenCalled();
  });

  it("lets him go on the launch's frame: the damage, the reaction at its speed, facing the thrower's way", () => {
    const t = thrower();
    const h = held();
    const throws = new Throws();
    throws.update(t, h);
    t.animStep = 2;
    // the state's 21st frame is the move's frame 20: the entry frame counts 1 here, 0 there
    t.stateFrame = 20;
    throws.update(t, h);
    expect(h.release).not.toHaveBeenCalled();
    t.stateFrame = 21;
    throws.update(t, h);
    expect(h.hurtBy).toHaveBeenCalledWith(40);
    expect(h.release).toHaveBeenCalledWith("reel_down", [-2.5, -8], undefined);
    // a hit like a blow's, counted after the reaction it may take the place of
    expect(h.tire).toHaveBeenCalledOnce();
    expect(vi.mocked(h.tire).mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(h.release).mock.invocationCallOrder[0]);
    expect(h.facing).toBe(1);
    // put where the last step holds him, then let go once
    expect([h.x, h.y]).toEqual([36, 136]);
    throws.update(t, h);
    expect(h.release).toHaveBeenCalledTimes(1);
  });

  it("lets him go where he stands when the throw is cut short", () => {
    const t = thrower();
    const h = held();
    const throws = new Throws();
    throws.update(t, h);
    Object.assign(t, { state: "hurt", grab: undefined });
    throws.update(t, h);
    expect(h.release).toHaveBeenCalledWith();
    expect(h.hurtBy).not.toHaveBeenCalled();
  });

  it("keeps him through to the next state's grab when that one catches, with nothing between", () => {
    const t = thrower();
    const h = held();
    const throws = new Throws();
    Object.assign(t, { grab: { ...GRAB, caught: true } });
    throws.update(t, h);
    Object.assign(t, { state: "throw_2", animation: "m9e" });
    throws.update(t, h);
    expect(h.release).not.toHaveBeenCalled();
    expect(h.hold).toHaveBeenLastCalledWith("m30_goku_9e");
  });

  it("makes a held body flash while it holds, and stops as it lets go", () => {
    const t = thrower();
    const h = Object.assign(held(), { shock: vi.fn() });
    const throws = new Throws();
    Object.assign(t, { grab: { ...GRAB, shocks: true } });
    throws.update(t, h);
    expect(h.shock).toHaveBeenLastCalledWith(true);
    Object.assign(t, { stateFrame: GRAB.launch.frame + 1 });
    throws.update(t, h);
    expect(h.shock).toHaveBeenLastCalledWith(false);
  });

  it("hangs him upside down from its frame, and has the camera wait for him past the launch", () => {
    const t = thrower();
    const h = Object.assign(held(), { flipHeld: vi.fn(), keepCamera: vi.fn() });
    const throws = new Throws();
    Object.assign(t, { grab: { ...GRAB, flips: { step: 2, frame: 5 }, launch: { ...GRAB.launch, stillCamera: true } } });
    throws.update(t, h);
    Object.assign(t, { animStep: 2, stateFrame: 3 });
    throws.update(t, h);
    expect(h.flipHeld).not.toHaveBeenCalled();
    // still at the step before, as the original's body is drawn a frame after it is placed
    expect(h.x).toBe(100 + 22 * 2);
    Object.assign(t, { stateFrame: 6 });
    throws.update(t, h);
    expect(h.flipHeld).toHaveBeenCalledWith(true);
    expect(h.x).toBe(100 - 32 * 2);
    // a step past it, before the launch: he stays where he hangs
    Object.assign(t, { animStep: 3, stateFrame: 7 });
    throws.update(t, h);
    expect(h.x).toBe(100 - 32 * 2);
    expect(h.keepCamera).not.toHaveBeenCalled();
    Object.assign(t, { stateFrame: GRAB.launch.frame + 1 });
    throws.update(t, h);
    expect(h.keepCamera).toHaveBeenCalled();
  });

  it("holds nobody who cannot be thrown", () => {
    const h = Object.assign(held(), { throwable: false });
    new Throws().update(thrower(), h);
    expect(h.hold).not.toHaveBeenCalled();
  });
});

describe("throwFoe", () => {
  const foe = () => ({ x: 372, y: 168, facing: -1, hurtBy: vi.fn(), release: vi.fn(), tire: vi.fn() });
  const by = (over = {}) => ({
    stateFrame: 62,
    facing: 1,
    placement: { scale: 1, facing: 1 },
    throwsFoe: { frame: 61, damage: 34, reaction: "reel_down", vel: [-6, -1], ahead: true, fx: { name: "burst_m", at: [16, -28] } },
    ...over,
  });
  const run = (t: object, f: object, effect = vi.fn()) => {
    throwFoe(t as never, f as never, effect);
    return effect;
  };

  it("strikes only on its frame", () => {
    const f = foe();
    run(by({ stateFrame: 61 }), f);
    expect(f.release).not.toHaveBeenCalled();
  });

  it("leaves him facing the thrower when it goes ahead, and turned otherwise", () => {
    const ahead = foe();
    run(by(), ahead);
    expect(ahead.facing).toBe(-1);
    expect(ahead.release).toHaveBeenCalledWith("reel_down", [-6, -1]);
    expect(ahead.hurtBy).toHaveBeenCalledWith(34);
    const behind = foe();
    run(by({ throwsFoe: { frame: 61, damage: 0, reaction: "reel_down", vel: [-6, -1] } }), behind);
    expect(behind.facing).toBe(1);
  });

  it("leaves its effect on him, toward the thrower's facing, as $20:CF89 does", () => {
    expect(run(by(), foe())).toHaveBeenCalledWith("burst_m", 388, 140);
    expect(run(by({ placement: { scale: 1, facing: -1 } }), foe())).toHaveBeenCalledWith("burst_m", 356, 140);
  });
});

describe("a throw's launch", () => {
  it("puts out its effects from the thrower and whitens the screen, once", () => {
    const t = thrower();
    (t as { grab?: GrabDef }).grab = { ...GRAB, launch: { ...GRAB.launch, fx: [{ name: "burst_l", at: [28, -80] }], flash: 16 } };
    const body = held();
    const world = { effect: vi.fn(), flash: vi.fn() };
    const throws = new Throws();
    t.stateFrame = 1;
    throws.update(t, body, world);
    expect(world.effect).not.toHaveBeenCalled();
    t.stateFrame = 21;
    throws.update(t, body, world);
    throws.update(t, body, world);
    expect(world.effect).toHaveBeenCalledTimes(1);
    expect(world.effect).toHaveBeenCalledWith("burst_l", 156, 40);
    expect(world.flash).toHaveBeenCalledWith(16);
  });
});
