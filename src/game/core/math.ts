export type Vec = { x: number; y: number };

export const vec = (x = 0, y = 0): Vec => ({ x, y });
export const len = (v: Vec) => Math.hypot(v.x, v.y);
export const norm = (v: Vec): Vec => {
  const l = len(v);
  return l < 1e-6 ? { x: 0, y: 0 } : { x: v.x / l, y: v.y / l };
};
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec, s: number): Vec => ({ x: a.x * s, y: a.y * s });
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Rect = { x: number; y: number; w: number; h: number };

/** Push a circle out of an axis-aligned rect. Returns corrected position. */
export function resolveCircleRect(p: Vec, r: number, rect: Rect): Vec {
  const cx = clamp(p.x, rect.x, rect.x + rect.w);
  const cy = clamp(p.y, rect.y, rect.y + rect.h);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 > r * r) return p;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    return { x: cx + (dx / d) * r, y: cy + (dy / d) * r };
  }
  // center inside rect: push along smallest axis
  const left = Math.abs(p.x - rect.x);
  const right = Math.abs(rect.x + rect.w - p.x);
  const top = Math.abs(p.y - rect.y);
  const bottom = Math.abs(rect.y + rect.h - p.y);
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: rect.x - r, y: p.y };
  if (m === right) return { x: rect.x + rect.w + r, y: p.y };
  if (m === top) return { x: p.x, y: rect.y - r };
  return { x: p.x, y: rect.y + rect.h + r };
}

export function circleHitsRect(p: Vec, r: number, rect: Rect) {
  const cx = clamp(p.x, rect.x, rect.x + rect.w);
  const cy = clamp(p.y, rect.y, rect.y + rect.h);
  return (p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r;
}

export function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Circle versus a filled forward sector (including the two straight edges). */
export function circleHitsSector(origin: Vec, dir: Vec, range: number, halfAngle: number, target: Vec, radius: number) {
  const delta = sub(target, origin);
  const distance = len(delta);
  const offset = angleDiff(Math.atan2(delta.y, delta.x), Math.atan2(dir.y, dir.x));
  const edgeAngle = clamp(offset, -halfAngle, halfAngle);
  const projection = clamp(distance * Math.cos(offset - edgeAngle), 0, range);
  const gap = Math.sqrt(Math.max(0, distance * distance + projection * projection - 2 * distance * projection * Math.cos(offset - edgeAngle)));
  return gap <= radius;
}

/** A wall blocks a sword hit along the caster-to-target segment. */
export function segmentHitsRect(start: Vec, end: Vec, rect: Rect) {
  let enter = 0, exit = 1;
  for (const [a, b, min, max] of [[start.x, end.x, rect.x, rect.x + rect.w], [start.y, end.y, rect.y, rect.y + rect.h]] as const) {
    const delta = b - a;
    if (Math.abs(delta) < 1e-6) {
      if (a < min || a > max) return false;
    } else {
      const t1 = (min - a) / delta, t2 = (max - a) / delta;
      enter = Math.max(enter, Math.min(t1, t2));
      exit = Math.min(exit, Math.max(t1, t2));
      if (enter > exit) return false;
    }
  }
  return true;
}
