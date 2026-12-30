import type { Effect, Fighter, Mob } from "../core/types";
import { GAME_CONFIG } from "../config/gameConfig";

export type Pose = {
  state: "idle" | "run" | "windup" | "strike" | "dash" | "hit";
  frame: number;
  stride: number;
  lean: number;
  twist: number;
  bob: number;
  squash: number;
};
type Motion = { x: number; y: number; time: number; phase: number; heading: number; moving: boolean };
// Object identity scopes this small visual history to a unit's lifetime, including new matches.
const motion = new WeakMap<Fighter | Mob, Motion>();

export function sampleMotion(unit: Fighter | Mob, time: number) {
  let saved = motion.get(unit);
  if (!saved || time < saved.time) {
    saved = { x: unit.pos.x, y: unit.pos.y, time, phase: 0, heading: "facing" in unit ? unit.facing : 0, moving: false };
    motion.set(unit, saved);
  }
  if (time > saved.time) {
    const dx = unit.pos.x - saved.x;
    const dy = unit.pos.y - saved.y;
    const distance = Math.hypot(dx, dy);
    saved.moving = distance > 0.02;
    // Travel, not wall-clock time: blocked feet stop and hit-stop freezes the pose.
    saved.phase += Math.min(distance, 20) / ("facing" in unit ? 13 : 7);
    if (saved.moving) saved.heading = Math.atan2(dy, dx);
    saved.x = unit.pos.x;
    saved.y = unit.pos.y;
    saved.time = time;
  }
  return { ...saved };
}

function pose(state: Pose["state"], progress: number): Pose {
  const frame = Math.min(7, Math.max(0, Math.floor(progress * 8)));
  const t = (frame + 0.5) / 8;
  const cycle = Math.sin(t * Math.PI * 2);
  const result: Pose = { state, frame, stride: 0, lean: 0, twist: 0, bob: 0, squash: 1 };
  if (state === "run") {
    result.stride = cycle;
    result.lean = 0.035;
    result.twist = cycle * 0.016;
    result.bob = -Math.abs(cycle) * 0.018;
  } else if (state === "windup") {
    result.lean = -0.055 * t;
    result.twist = -0.11 * t;
    result.squash = 1 - t * 0.035;
  } else if (state === "strike") {
    const sweep = Math.sin(t * Math.PI);
    result.lean = sweep * 0.095;
    result.twist = Math.sin(t * Math.PI * 1.5) * 0.15;
    result.bob = -sweep * 0.013;
  } else if (state === "dash") {
    result.lean = 0.13;
    result.stride = 0.45;
    result.squash = 0.94;
  } else if (state === "hit") {
    result.lean = -0.06 * (1 - t);
    result.twist = -0.04 * (1 - t);
    result.squash = 0.97 + t * 0.03;
  } else {
    result.bob = cycle * 0.004;
    result.squash = 1 + cycle * 0.006;
    result.twist = cycle * 0.003;
  }
  return result;
}

export function fighterPose(f: Fighter, effects: readonly Effect[], time: number, phase: number, moving: boolean): Pose {
  const windup = effects.find(e => e.owner === f.id && e.kind === "telegraph-swing");
  const strike = effects.find(e => e.owner === f.id && e.kind === "slash");
  if (f.dashFor > 0) return pose("dash", 0);
  if (windup) return pose("windup", 1 - windup.life / windup.maxLife);
  if (strike) return pose("strike", 1 - strike.life / strike.maxLife);
  if (f.hitFlash > 0) return pose("hit", 1 - Math.min(1, f.hitFlash / 0.12));
  return pose(moving ? "run" : "idle", ((moving ? phase / (Math.PI * 2) : time * 0.65) % 1 + 1) % 1);
}

export function crawlerPose(m: Mob, time: number, phase: number, moving: boolean): Pose {
  if (m.hitFlash > 0) return pose("hit", 1 - Math.min(1, m.hitFlash / 0.12));
  const cooldown = GAME_CONFIG.mobs.crawler.attackCooldown;
  if (m.state === "ATTACK" && m.attackTimer > cooldown - 0.3) return pose("strike", Math.min(1, (cooldown - m.attackTimer) / 0.3));
  return pose(moving ? "run" : "idle", ((moving ? phase / (Math.PI * 2) : time * 0.45) % 1 + 1) % 1);
}