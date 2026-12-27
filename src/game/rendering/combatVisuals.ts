import type { Effect, Fighter } from "../core/types";

/** Cosmetic fragments use the existing effect lifetime, not a new particle simulation. */
export function drawImpactSparks(ctx: CanvasRenderingContext2D, e: Effect) {
  const remaining = Math.max(0, e.life / e.maxLife);
  const age = 1 - remaining;
  const radius = e.radius ?? 24;
  ctx.save();
  ctx.translate(e.pos.x, e.pos.y);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = remaining * remaining;
  ctx.lineCap = "round";
  const seed = [...e.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.399 + seed;
    const reach = radius * (0.3 + age * (0.8 + i % 3 * 0.3));
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach * 0.65 + age * age * 12;
    ctx.strokeStyle = i % 3 ? "#d8ac6e" : "#fff0cc";
    ctx.lineWidth = i % 3 ? 1.2 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * (3 + remaining * 8), y + Math.sin(angle) * (3 + remaining * 8));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSwordSweep(ctx: CanvasRenderingContext2D, e: Effect) {
  if (!e.dir) return;
  const t = Math.max(0, e.life / e.maxLife);
  const age = 1 - t;
  const a = Math.atan2(e.dir.y, e.dir.x);
  const arc = e.arc ?? Math.PI / 3;
  const reach = e.radius ?? 100;
  const heavy = reach > 110;
  const sweep = a - arc + age * arc * 2;
  const start = Math.max(a - arc, sweep - (heavy ? 1.0 : 0.7));
  ctx.save();
  ctx.translate(e.pos.x, e.pos.y);
  ctx.globalAlpha = Math.min(1, t * 2.5);
  // Broad transparent ribbon behind a narrow, hot steel edge.
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, reach * (0.72 + i * 0.055), start, sweep);
    ctx.lineWidth = heavy ? 11 - i * 2 : 8 - i * 1.5;
    ctx.strokeStyle = i === 3 ? "rgba(255,241,206,0.85)" : `rgba(173,139,92,${0.1 + i * 0.06})`;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = "#fff3da";
  ctx.lineWidth = heavy ? 3 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, reach * 0.88, Math.max(start, sweep - 0.28), sweep);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  // Q leaves short-lived fractured stone inside its actual sector, not a larger attack.
  if (heavy) {
    ctx.globalAlpha = t * 0.42;
    ctx.strokeStyle = "#baa286";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const heading = a - arc * 0.8 + i * arc * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(heading) * 45, Math.sin(heading) * 45);
      ctx.lineTo(Math.cos(heading + 0.05) * reach * 0.58, Math.sin(heading + 0.05) * reach * 0.58);
      ctx.lineTo(Math.cos(heading) * reach * 0.84, Math.sin(heading) * reach * 0.84);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = Math.min(1, t * 2.5);
  ctx.rotate(sweep);
  const steel = ctx.createLinearGradient(0, -5, 0, 6);
  steel.addColorStop(0, "#fcf7e6");
  steel.addColorStop(0.45, "#bcc3c6");
  steel.addColorStop(1, "#515760");
  ctx.beginPath();
  ctx.moveTo(22, -3);
  ctx.quadraticCurveTo(reach * 0.7, -9, reach, 0);
  ctx.lineTo(reach * 0.72, 6);
  ctx.lineTo(22, 3);
  ctx.closePath();
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.fillStyle = "#a18b61";
  ctx.fillRect(22, -8, 4, 16);
  ctx.restore();
}

export function drawRushEmbers(ctx: CanvasRenderingContext2D, f: Fighter, time: number) {
  if (f.ultActiveFor <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const phase = (time * 0.9 + i / 9) % 1;
    const angle = i * 2.399;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
    ctx.fillStyle = i % 3 ? "#d39a52" : "#ffdfac";
    ctx.fillRect(f.pos.x + Math.cos(angle) * (f.radius + 8), f.pos.y + Math.sin(angle) * 12 - phase * 62, 1.8, 3);
  }
  ctx.restore();
}