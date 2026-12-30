import floorUrl from "@/assets/arena/ancient-stone.webp";
import vanguardUrl from "@/assets/arena/vanguard-directions.webp";
import crawlerUrl from "@/assets/arena/crawler-directions.webp";
import type { Pose } from "./characterAnimation";

type SpriteKind = "vanguard" | "crawler";
type Texture = { image: HTMLImageElement; ready: boolean; flash: HTMLCanvasElement | null };
const textures = new Map<string, Texture>();
const urls = { floor: floorUrl, vanguard: vanguardUrl, crawler: crawlerUrl };
// Bounded cutout-frame cache. No allocations or image processing on warm frames.
const posedFrames = new Map<string, HTMLCanvasElement>();
const MAX_POSED_FRAMES = 128;

function animatedFrame(art: Texture, kind: SpriteKind, direction: number, pose: Pose, hitFlash: boolean) {
  const key = `${kind}:${direction}:${pose.state}:${pose.frame}:${hitFlash}`;
  const cached = posedFrames.get(key);
  if (cached) return cached;
  const frame = document.createElement("canvas");
  const size = kind === "vanguard" ? 192 : 128;
  const padding = 24;
  frame.width = frame.height = size + padding * 2;
  const ctx = frame.getContext("2d");
  if (!ctx) return null;
  const cellW = art.image.naturalWidth / 4;
  const cellH = art.image.naturalHeight / 2;
  const sx = (direction % 4) * cellW;
  const sy = Math.floor(direction / 4) * cellH;
  const angle = direction * Math.PI / 4;
  const forward = Math.cos(angle);
  const vertical = Math.sin(angle);
  // Connected horizontal cutout bands: boots alternate, shoulders counter-turn,
  // cloth follows through. Small overlaps prevent cracks at band boundaries.
  const bands = 32;
  for (let row = 0; row < bands; row++) {
    const y = row / bands;
    const upper = Math.max(0, 1 - y / 0.87);
    const legs = kind === "vanguard" ? Math.max(0, (y - 0.72) / 0.28) : Math.max(0, (y - 0.42) / 0.58);
    const torsoX = (pose.lean * forward * upper + pose.twist * Math.sin(y * Math.PI)) * size;
    const torsoY = (pose.bob + pose.lean * vertical * upper * 0.38) * size;
    // Split only the boots, below the blade and cape's shoulder attachment.
    for (let side = 0; side < 2; side++) {
      const sign = side === 0 ? -1 : 1;
      const legGroup = kind === "crawler" ? Math.cos(y * Math.PI * 6) : 1;
      const step = pose.stride * sign * legs * legGroup * size * (kind === "vanguard" ? 0.028 : 0.045);
      const dx = padding + side * size / 2 + torsoX + step * Math.sin(angle);
      const dy = padding + y * size * pose.squash + torsoY + step * Math.cos(angle);
      const drawBand = (source: CanvasImageSource) => ctx.drawImage(source,
        sx + side * cellW / 2, sy + y * cellH, cellW / 2, cellH / bands,
        dx, dy, size / 2 + 0.5, size / bands * pose.squash + 0.7);
      drawBand(art.image);
      if (hitFlash && art.flash) {
        ctx.globalAlpha = 0.7;
        drawBand(art.flash);
        ctx.globalAlpha = 1;
      }
    }
  }
  if (posedFrames.size >= MAX_POSED_FRAMES) {
    const oldest = posedFrames.keys().next().value;
    if (oldest !== undefined) posedFrames.delete(oldest);
  }
  posedFrames.set(key, frame);
  return frame;
}

// Called only by the browser's animation loop; imports stay safe during SSR.
function texture(kind: keyof typeof urls): Texture | undefined {
  const existing = textures.get(kind);
  if (existing) return existing.ready ? existing : undefined;
  const image = new Image();
  const entry: Texture = { image, ready: false, flash: null };
  textures.set(kind, entry);
  image.decoding = "async";
  image.onload = () => {
    entry.ready = true;
    if (kind === "floor") return;
    const mask = document.createElement("canvas");
    mask.width = image.naturalWidth;
    mask.height = image.naturalHeight;
    const context = mask.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = "source-in";
    context.fillStyle = "#fff4dc";
    context.fillRect(0, 0, mask.width, mask.height);
    entry.flash = mask;
  };
  // A failed request retains the original procedural art, without retrying every frame.
  image.onerror = () => { entry.ready = false; };
  image.src = urls[kind];
  return undefined;
}

export function drawStoneFloor(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const art = texture("floor");
  if (!art) return false;
  ctx.drawImage(art.image, 0, 0, width, height);
  ctx.fillStyle = "rgba(8,7,12,0.24)";
  ctx.fillRect(0, 0, width, height);
  return true;
}

/** Reuse the arena's real stone grain on masonry, without additional downloads. */
export function drawStoneSurface(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): boolean {
  const art = texture("floor");
  if (!art) return false;
  const sourceW = Math.min(art.image.naturalWidth, width * 2);
  const sourceH = Math.min(art.image.naturalHeight, height * 2);
  ctx.drawImage(art.image, art.image.naturalWidth * 0.12, art.image.naturalHeight * 0.08, sourceW, sourceH, x, y, width, height);
  return true;
}

export function drawDirectionalSprite(
  ctx: CanvasRenderingContext2D, kind: SpriteKind, angle: number,
  x: number, y: number, size: number, hitFlash: boolean,
  pose?: Pose,
): boolean {
  const art = texture(kind);
  if (!art) return false;
  const direction = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  if (pose) {
    const frame = animatedFrame(art, kind, direction, pose, hitFlash);
    if (frame) {
      const sourceSize = kind === "vanguard" ? 192 : 128;
      const padding = 24 * size / sourceSize;
      ctx.drawImage(frame, x - padding, y - padding, size + padding * 2, size + padding * 2);
      return true;
    }
  }
  const cellW = art.image.naturalWidth / 4;
  const cellH = art.image.naturalHeight / 2;
  const sx = (direction % 4) * cellW;
  const sy = Math.floor(direction / 4) * cellH;
  ctx.drawImage(art.image, sx, sy, cellW, cellH, x, y, size, size);
  if (hitFlash && art.flash) {
    ctx.save();
    ctx.globalAlpha *= 0.7;
    ctx.drawImage(art.flash, sx, sy, cellW, cellH, x, y, size, size);
    ctx.restore();
  }
  return true;
}