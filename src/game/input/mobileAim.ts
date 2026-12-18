import { GAME_CONFIG as C } from "../config/gameConfig";
import { dist, norm, type Vec } from "../core/math";
import type { AbilityKey } from "../core/types";

export const AIM_DEAD_ZONE = 18;
export type AimTarget = { pos: Vec; radius: number; alive: boolean };
export type CancelBounds = { left: number; right: number; top: number; bottom: number };

export function isInCancelZone(point: Vec, bounds: CancelBounds | null) {
  return !!bounds && point.x >= bounds.left && point.x <= bounds.right && point.y >= bounds.top && point.y <= bounds.bottom;
}

/** Prefer a reachable opponent; otherwise let tap attacks farm nearby neutrals. */
export function tapAim(ability: AbilityKey, origin: Vec, enemy: AimTarget, mobs: readonly AimTarget[], fallback: Vec, movement: Vec): Vec {
  if (ability === "w") return norm(movement.x || movement.y ? movement : fallback);
  if (ability !== "basic" && ability !== "q") return fallback;
  const range = ability === "q" ? C.abilities.q.range : C.vanguard.attackRange;
  const reachable = (target: AimTarget) => target.alive && dist(origin, target.pos) <= range + target.radius;
  let target: AimTarget | undefined = reachable(enemy) ? enemy : undefined;
  if (!target) {
    for (const mob of mobs) {
      if (reachable(mob) && (!target || dist(origin, mob.pos) < dist(origin, target.pos))) target = mob;
    }
  }
  return target ? norm({ x: target.pos.x - origin.x, y: target.pos.y - origin.y }) : fallback;
}

export class AimGesture {
  private pointer: number | null = null;
  private origin: Vec = { x: 0, y: 0 };
  dragged = false;

  start(pointer: number, origin: Vec) {
    if (this.pointer !== null) return false;
    this.pointer = pointer;
    this.origin = origin;
    this.dragged = false;
    return true;
  }
  owns(pointer: number) { return this.pointer === pointer; }
  move(pointer: number, point: Vec) {
    if (!this.owns(pointer)) return null;
    const delta = { x: point.x - this.origin.x, y: point.y - this.origin.y };
    if (Math.hypot(delta.x, delta.y) >= AIM_DEAD_ZONE) this.dragged = true;
    return delta;
  }
  finish(pointer: number, cancelled: boolean, ready: boolean): "tap" | "drag" | null {
    if (!this.owns(pointer)) return null;
    this.pointer = null;
    return cancelled || !ready ? null : this.dragged ? "drag" : "tap";
  }
}