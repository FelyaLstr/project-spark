import { describe, test, expect } from "bun:test";
import { GameEngine } from "./GameEngine.ts";
import { GAME_CONFIG as C } from "../config/gameConfig.ts";
import { circleHitsSector } from "../core/math.ts";
import { createAIController } from "../ai/AIController.ts";

const right = { x: 1, y: 0 };
function duel(distance = 80) {
  const engine = new GameEngine();
  engine.phase = "PLAYING";
  engine.player.pos = { x: 700, y: 450 };
  engine.enemy.pos = { x: 700 + distance, y: 450 };
  return engine;
}
function advance(engine, seconds) {
  // Disable opponent actions only in this deterministic combat check.
  engine.ai = { think: () => ({ move: { x: 0, y: 0 }, aim: right, cast: null }) };
  for (let t = 0; t < seconds; t += 0.01) engine.update(0.01, { move: { x: 0, y: 0 }, aim: right, cast: null });
}
describe("pure swordsman", () => {
  test("ATK is an immediate close sword strike, never a projectile", () => {
    const e = duel();
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBe(284);
    expect(e.projectiles).toHaveLength(0);
    expect(e.effects.some(fx => fx.kind === "slash")).toBe(true);
    expect(e.player.stats.abilitiesHit).toBe(1);
  });
  test("ATK cannot hit behind the blade", () => {
    const e = duel(-80);
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBe(300);
    expect(e.player.stats.abilitiesMissed).toBe(1);
  });
  test("ATK cannot hit at old ranged-attack distance", () => {
    const e = duel(300);
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBe(300);
  });
  test("sword strikes cannot pass through arena walls", () => {
    const e = duel();
    e.player.pos = { x: 540, y: 600 };
    e.enemy.pos = { x: 620, y: 600 };
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBe(300);
  });
  test("Q telegraphs then lands one heavy sword hit", () => {
    const e = duel(130);
    e.tryCast(e.player, "q", right);
    expect(e.enemy.hp).toBe(300);
    expect(e.effects.some(fx => fx.kind === "telegraph-swing")).toBe(true);
    advance(e, 0.2);
    expect(e.enemy.hp).toBe(300);
    advance(e, 0.15);
    expect(e.enemy.hp).toBe(254);
    expect(e.projectiles).toHaveLength(0);
    advance(e, 0.3);
    expect(e.enemy.hp).toBe(254);
  });
  test("Q can be dodged by leaving its short reach before impact", () => {
    const e = duel(130);
    e.tryCast(e.player, "q", right);
    e.enemy.pos.x = 1100;
    advance(e, 0.35);
    expect(e.enemy.hp).toBe(300);
    expect(e.player.stats.abilitiesMissed).toBe(1);
  });
  test("existing dash invulnerability also evades a sword", () => {
    const e = duel();
    e.enemy.invulnFor = 0.3;
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBe(300);
    expect(e.effects.some(fx => fx.text === "DODGE")).toBe(true);
  });
  test("enemy uses the exact same sword damage path", () => {
    const e = duel();
    e.tryCast(e.enemy, "basic", { x: -1, y: 0 });
    expect(e.player.hp).toBe(284);
    expect(e.projectiles).toHaveLength(0);
  });
  test("sword damage keeps existing POWER and CORE multipliers", () => {
    const e = duel();
    e.player.upgrades.power = 1;
    e.player.buffs.overchargeFor = 10;
    e.tryCast(e.player, "basic", right);
    expect(e.enemy.hp).toBeCloseTo(300 - 16 * 1.05 * 1.1);
  });
  test("sector uses circle edges, not just target centers", () => {
    expect(circleHitsSector({x:0,y:0}, right, 100, Math.PI/3, {x:115,y:0}, 22)).toBe(true);
    expect(circleHitsSector({x:0,y:0}, right, 100, Math.PI/3, {x:125,y:0}, 22)).toBe(false);
  });
  test("AI approaches to sword range instead of keeping mage spacing", () => {
    const e = duel(220);
    const cmd = createAIController("normal").think({ self: e.player, foe: e.enemy, mobs: [], camps: [], projectiles: [], walls: [], coreActive: false, corePos: e.corePos, buy: () => false }, 0.01);
    expect(cmd.move.x).toBeGreaterThan(0);
  });
  test("new match removes pending cleaves and resets cooldowns", () => {
    const e = duel();
    e.tryCast(e.player, "q", right);
    e.reset();
    e.phase = "PLAYING";
    advance(e, 0.4);
    expect(e.enemy.hp).toBe(300);
    expect(e.player.cooldowns.q).toBe(0);
    expect(e.effects.some(fx => fx.kind === "slash")).toBe(false);
  });
});
