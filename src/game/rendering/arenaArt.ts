import floorUrl from "@/assets/arena/ancient-stone.webp";
import vanguardUrl from "@/assets/arena/vanguard-directions.webp";
import crawlerUrl from "@/assets/arena/crawler-directions.webp";

type SpriteKind = "vanguard" | "crawler";
type Texture = { image: HTMLImageElement; ready: boolean; flash: HTMLCanvasElement | null };
const textures = new Map<string, Texture>();
const urls = { floor: floorUrl, vanguard: vanguardUrl, crawler: crawlerUrl };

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
): boolean {
  const art = texture(kind);
  if (!art) return false;
  const direction = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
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