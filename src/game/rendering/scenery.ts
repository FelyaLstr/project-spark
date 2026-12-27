import { GAME_CONFIG as C } from "../config/gameConfig";
import type { GameEngine } from "../combat/GameEngine";
import { drawStoneSurface } from "./arenaArt";

type Wall = (typeof C.arena.walls)[number];
const HEIGHT = 30;
// Finite, browser-created cache: one bitmap per configured wall size.
const masonry = new Map<string, HTMLCanvasElement>();

function wallArt(w: Wall): HTMLCanvasElement | null {
  const key = `${w.w}:${w.h}`;
  const saved = masonry.get(key);
  if (saved) return saved;
  const canvas = document.createElement("canvas");
  canvas.width = w.w + 4;
  canvas.height = w.h + HEIGHT + 4;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.translate(2, HEIGHT + 2);
  // Vertical face terminates at the unchanged ground/collision anchor.
  const face = ctx.createLinearGradient(0, w.h - HEIGHT, 0, w.h);
  face.addColorStop(0, "#514539");
  face.addColorStop(0.35, "#302a29");
  face.addColorStop(1, "#121015");
  ctx.fillStyle = face;
  ctx.fillRect(0, w.h - HEIGHT, w.w, HEIGHT);
  for (let x = 0; x < w.w; x += 38) {
    ctx.fillStyle = "#0b0a0e";
    ctx.fillRect(x, w.h - HEIGHT + 2, 2, HEIGHT - 2);
    ctx.fillStyle = "rgba(197,171,121,0.12)";
    ctx.fillRect(x + 3, w.h - HEIGHT + 2, 1, HEIGHT - 4);
  }
  ctx.fillStyle = "#4c443e";
  ctx.fillRect(0, -HEIGHT, w.w, w.h);
  const textured = drawStoneSurface(ctx, 0, -HEIGHT, w.w, w.h);
  const shade = ctx.createLinearGradient(0, -HEIGHT, w.w, w.h - HEIGHT);
  shade.addColorStop(0, "rgba(167,147,111,0.28)");
  shade.addColorStop(1, "rgba(14,11,18,0.6)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, -HEIGHT, w.w, w.h);
  // Deterministic chips, seams and mineral specks; never random or updated per frame.
  for (let y = -HEIGHT; y < w.h - HEIGHT; y += 32) {
    const row = Math.floor((y + HEIGHT) / 32);
    ctx.fillStyle = "rgba(5,4,7,0.62)";
    if (y > -HEIGHT) ctx.fillRect(1, y, w.w - 2, 2);
    for (let x = row % 2 ? 24 : 48; x < w.w; x += 48) {
      ctx.fillRect(x, y + 2, 2, Math.min(30, w.h - HEIGHT - y));
      ctx.fillStyle = "rgba(193,177,148,0.18)";
      ctx.fillRect(x + 2, y + 3, 1, Math.min(25, w.h - HEIGHT - y));
      ctx.fillStyle = "rgba(5,4,7,0.62)";
    }
  }
  for (let i = 0; i < Math.ceil(w.w * w.h / 65); i++) {
    const x = (i * 37 + i * i * 3) % w.w;
    const y = (i * 23 + i * i * 7) % w.h - HEIGHT;
    ctx.fillStyle = i % 3 ? "rgba(5,4,7,0.2)" : "rgba(209,193,162,0.16)";
    ctx.fillRect(x, y, 1 + i % 3, 1);
  }
  ctx.strokeStyle = "#141016";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -HEIGHT, w.w, w.h);
  ctx.strokeStyle = "rgba(201,177,133,0.65)";
  ctx.lineWidth = 1;
  ctx.strokeRect(2, -HEIGHT + 2, w.w - 4, w.h - 4);
  ctx.strokeStyle = "rgba(130,103,65,0.7)";
  ctx.strokeRect(6, -HEIGHT + 6, w.w - 12, w.h - 12);
  ctx.fillStyle = "rgba(188,155,97,0.5)";
  for (const x of [8, w.w - 9]) for (const y of [-HEIGHT + 8, w.h - HEIGHT - 9]) ctx.fillRect(x, y, 2, 2);
  // Do not cache the fallback: the stone image may still be arriving.
  if (textured) masonry.set(key, canvas);
  return canvas;
}

export function drawWallShadows(ctx: CanvasRenderingContext2D) {
  ctx.save();
  for (const w of C.arena.walls) {
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.lineTo(w.x + w.w, w.y);
    ctx.lineTo(w.x + w.w + 22, w.y + w.h + 20);
    ctx.lineTo(w.x + 22, w.y + w.h + 20);
    ctx.lineTo(w.x, w.y + w.h);
    ctx.closePath();
    ctx.fillStyle = "rgba(3,2,7,0.42)";
    ctx.fill();
    const ao = ctx.createLinearGradient(0, w.y + w.h, 0, w.y + w.h + 12);
    ao.addColorStop(0, "rgba(0,0,0,0.52)");
    ao.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = ao;
    ctx.fillRect(w.x - 2, w.y + w.h, w.w + 6, 12);
  }
  ctx.restore();
}

export function drawRaisedWall(ctx: CanvasRenderingContext2D, w: Wall, player: { x: number; y: number }) {
  const art = wallArt(w);
  if (!art) return;
  ctx.save();
  // A fighter behind masonry remains locatable; only its covering wall fades.
  if (player.y < w.y + w.h && player.y > w.y - HEIGHT - 80 && player.x > w.x - 45 && player.x < w.x + w.w + 45) ctx.globalAlpha = 0.46;
  ctx.drawImage(art, w.x - 2, w.y - HEIGHT - 2);
  ctx.restore();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${strength})`);
  g.addColorStop(0.35, `rgba(${color},${strength * 0.5})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function drawGroundLighting(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const pulse = 0.85 + Math.sin(engine.time * 2) * 0.15;
  glow(ctx, engine.corePos.x, engine.corePos.y, 260, "126,90,190", engine.core.active ? 0.22 * pulse : 0.065);
  for (const camp of engine.camps) {
    if (camp.phase === "AVAILABLE" || camp.phase === "COMBAT") glow(ctx, camp.pos.x, camp.pos.y, camp.radius + 45, "132,100,168", 0.095 * pulse);
  }
  for (const pad of [C.arena.spawnA, C.arena.spawnB]) glow(ctx, pad.x, pad.y, 150, "182,133,70", 0.08);
  ctx.restore();
}

export function drawAtmosphere(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save();
  // Edge haze only: the middle and all combat warnings stay crisp.
  for (const y of [55, C.arena.height - 55]) {
    for (let i = 0; i < 5; i++) {
      const x = 100 + i * 350 + Math.sin(time * 0.12 + i) * 35;
      glow(ctx, x, y, 160, "97,80,121", 0.075);
    }
  }
  // Fixed count and analytical motion, no particle state or engine writes.
  for (let i = 0; i < 44; i++) {
    const x = (i * 173.3 + Math.sin(time * 0.16 + i) * 14 + C.arena.width) % C.arena.width;
    const y = (i * 97.7 - time * (2 + i % 3) % C.arena.height + C.arena.height) % C.arena.height;
    ctx.globalAlpha = 0.08 + (Math.sin(time * 0.6 + i) + 1) * 0.09;
    ctx.fillStyle = i % 5 ? "#c8bba0" : "#b8a0d5";
    ctx.fillRect(x, y, i % 7 ? 1.2 : 2, 1.2);
  }
  ctx.restore();
}

export function drawCoreRelic(ctx: CanvasRenderingContext2D, engine: GameEngine) {
  const { x, y } = engine.corePos;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(5, 7, 38, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dy, color] of [[0, "#19151e"], [-6, "#4b4037"], [-10, "#76634a"]] as const) {
    ctx.beginPath();
    ctx.ellipse(0, dy, 30, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  const active = engine.core.active;
  const bob = active ? Math.sin(engine.time * 2.5) * 3 : 0;
  const tip = -47 + bob;
  ctx.globalCompositeOperation = "screen";
  glow(ctx, 0, tip + 16, active ? 70 : 25, "154,112,223", active ? 0.38 : 0.08);
  ctx.globalCompositeOperation = "source-over";
  ctx.beginPath();
  ctx.moveTo(0, tip);
  ctx.lineTo(13, tip + 20);
  ctx.lineTo(0, tip + 38);
  ctx.lineTo(-13, tip + 20);
  ctx.closePath();
  ctx.fillStyle = active ? "#75509d" : "#39313f";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, tip);
  ctx.lineTo(-13, tip + 20);
  ctx.lineTo(0, tip + 38);
  ctx.closePath();
  ctx.fillStyle = active ? "#c5a1ec" : "#5b4e63";
  ctx.fill();
  ctx.strokeStyle = active ? "#ead8ff" : "#85708f";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, tip);
  ctx.lineTo(0, tip + 38);
  ctx.stroke();
  ctx.restore();
}