import { describe, test, expect } from "bun:test";
import { GameEngine } from "../combat/GameEngine.ts";
import { makeMob } from "../mobs/mobs.ts";
import { GAME_CONFIG } from "../config/gameConfig.ts";
import { sampleMotion, fighterPose, crawlerPose } from "./characterAnimation.ts";

describe("render-only character animation", () => {
  test("feet advance only with travelled distance and stop against a wall", () => {
    const f = new GameEngine().player;
    sampleMotion(f, 0);
    f.pos.x += 13;
    const walking = sampleMotion(f, 0.05);
    expect(walking.phase).toBe(1);
    expect(walking.moving).toBe(true);
    const blocked = sampleMotion(f, 0.1);
    expect(blocked.phase).toBe(1);
    expect(blocked.moving).toBe(false);
    expect(fighterPose(f, [], 0.1, blocked.phase, blocked.moving).state).toBe("idle");
  });
  test("drawing twice at the same simulation time does not advance feet", () => {
    const f = new GameEngine().player;
    sampleMotion(f, 0);
    f.pos.x += 13;
    const first = sampleMotion(f, 0.05);
    expect(sampleMotion(f, 0.05)).toEqual(first);
  });
  test("Q windup and strike use actual owner effects, ahead of locomotion", () => {
    const e = new GameEngine();
    const f = e.player;
    e.tryCast(f, "q", { x: 1, y: 0 });
    expect(fighterPose(f, e.effects, 0, 1, true).state).toBe("windup");
    const fx = e.effects.find(x => x.kind === "telegraph-swing");
    const early = fighterPose(f, e.effects, 0, 1, true);
    fx.life = fx.maxLife / 4;
    const late = fighterPose(f, e.effects, 0, 1, true);
    expect(late.twist).toBeLessThan(early.twist);
    expect(fighterPose(e.enemy, e.effects, 0, 1, true).state).toBe("run");
    e.tryCast(f, "basic", { x: 1, y: 0 });
    expect(fighterPose(f, e.effects.filter(x => x.kind === "slash"), 0, 0, false).state).toBe("strike");
  });
  test("dash and hit reactions have distinct poses", () => {
    const f = new GameEngine().player;
    f.dashFor = 0.1;
    expect(fighterPose(f, [], 0, 0, false).state).toBe("dash");
    f.dashFor = 0;
    f.hitFlash = 0.1;
    expect(fighterPose(f, [], 0, 0, false).state).toBe("hit");
  });
  test("crawler turns in direction of travel including the return journey", () => {
    const m = makeMob("crawler", { x: 300, y: 300 }, 0);
    sampleMotion(m, 0);
    m.pos.x += 10;
    expect(sampleMotion(m, 0.05).heading).toBe(0);
    m.pos.x -= 10;
    expect(Math.abs(sampleMotion(m, 0.1).heading)).toBe(Math.PI);
    m.state = "ATTACK";
    m.attackTimer = GAME_CONFIG.mobs.crawler.attackCooldown;
    expect(crawlerPose(m, 0.1, 1, false).state).toBe("strike");
  });
  test("all animation reads preserve match data and a fresh unit starts at rest", () => {
    const e = new GameEngine();
    const before = JSON.stringify(e.snapshot());
    for (let t = 0; t < 1; t += 0.05) {
      const m = sampleMotion(e.player, t);
      fighterPose(e.player, e.effects, t, m.phase, m.moving);
    }
    expect(JSON.stringify(e.snapshot())).toBe(before);
    expect(sampleMotion(new GameEngine().player, 0).phase).toBe(0);
  });
});