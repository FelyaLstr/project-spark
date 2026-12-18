import { describe, test, expect } from "bun:test";
import { AimGesture, isInCancelZone, tapAim } from "./mobileAim.ts";
import { InputController } from "./InputController.ts";

const target = (x, y, alive = true) => ({ pos: { x, y }, radius: 15, alive });
const origin = { x: 0, y: 0 };
const fallback = { x: 0, y: -1 };

describe("mobile cast rules", () => {
  test("small finger jitter is a tap; drag casts only on release", () => {
    const gesture = new AimGesture();
    expect(gesture.start(1, { x: 100, y: 100 })).toBe(true);
    gesture.move(1, { x: 110, y: 103 });
    expect(gesture.finish(1, false, true)).toBe("tap");
    gesture.start(2, origin);
    gesture.move(2, { x: 30, y: 0 });
    expect(gesture.finish(2, false, true)).toBe("drag");
    expect(gesture.finish(2, false, true)).toBeNull();
  });
  test("cancel and unavailable ability never cast", () => {
    const gesture = new AimGesture();
    gesture.start(1, origin);
    expect(gesture.finish(1, true, true)).toBeNull();
    gesture.start(1, origin);
    expect(gesture.finish(1, false, false)).toBeNull();
  });
  test("second finger cannot take over an active ability", () => {
    const gesture = new AimGesture();
    gesture.start(1, origin);
    expect(gesture.start(2, origin)).toBe(false);
    expect(gesture.move(2, { x: 30, y: 0 })).toBeNull();
    expect(gesture.finish(2, false, true)).toBeNull();
    expect(gesture.finish(1, false, true)).toBe("tap");
  });
  test("cancel area follows its bounds and allows leaving it", () => {
    const bounds = { left: 100, right: 180, top: 100, bottom: 180 };
    expect(isInCancelZone({ x: 130, y: 140 }, bounds)).toBe(true);
    expect(isInCancelZone({ x: 90, y: 140 }, bounds)).toBe(false);
    expect(isInCancelZone(origin, null)).toBe(false);
  });
  test("tap prefers a reachable enemy over a closer mob", () => {
    expect(tapAim("q", origin, target(200, 0), [target(0, 20)], fallback, origin)).toEqual({ x: 1, y: 0 });
  });
  test("tap farms nearest live mob when opponent is out of range", () => {
    expect(tapAim("basic", origin, target(900, 0), [target(0, 50, false), target(0, 100), target(200, 0)], fallback, origin)).toEqual({ x: 0, y: 1 });
    expect(tapAim("basic", origin, target(900, 0), [], fallback, origin)).toEqual(fallback);
  });
  test("tap dash follows movement, not enemy", () => {
    expect(tapAim("w", origin, target(200, 0), [], fallback, { x: -1, y: 0 })).toEqual({ x: -1, y: 0 });
    expect(tapAim("w", origin, target(200, 0), [], fallback, origin)).toEqual(fallback);
  });
  test("movement does not overwrite aim; queued cast preserves release direction", () => {
    const input = new InputController();
    input.setAim({ x: 1, y: 0 });
    input.setMove({ x: 0, y: 1 });
    expect(input.consume().aim).toEqual({ x: 1, y: 0 });
    input.queue("q");
    input.setAim({ x: 0, y: -1 });
    expect(input.consume()).toEqual({ move: { x: 0, y: 1 }, aim: { x: 1, y: 0 }, cast: "q" });
    expect(input.consume().cast).toBeNull();
  });
  test("focus loss clears movement and pending casts", () => {
    const input = new InputController();
    input.keyDown("KeyW");
    input.queue("q");
    input.reset();
    expect(input.consume().move).toEqual(origin);
    expect(input.consume().cast).toBeNull();
  });
});
