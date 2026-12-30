/**
 * Canvas helpers shared by the aligner preview, the camera, the saved photos and the final export,
 * so what the user sees while aligning is exactly what gets saved.
 */

/** Standard clinical frame: portrait 4:5. */
export const FRAME_ASPECT = 4 / 5;
/** Resolution of aligned photos stored in the record. */
export const OUTPUT_WIDTH = 1600;
export const OUTPUT_HEIGHT = 2000;

export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 5;

export interface AlignTransform {
  /** Horizontal offset as a fraction of the frame width. */
  x: number;
  /** Vertical offset as a fraction of the frame height. */
  y: number;
  /** 1 = image covers the frame; < 1 zooms out and shows the whole photo. */
  zoom: number;
  /** Degrees. */
  rotation: number;
  flip: boolean;
}

export const IDENTITY_TRANSFORM: AlignTransform = { x: 0, y: 0, zoom: 1, rotation: 0, flip: false };

export function isIdentity(t: AlignTransform) {
  return t.x === 0 && t.y === 0 && t.zoom === 1 && t.rotation === 0 && !t.flip;
}

export type Drawable = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

export function sourceSize(source: Drawable) {
  if (source instanceof HTMLVideoElement) return { w: source.videoWidth, h: source.videoHeight };
  if (source instanceof HTMLImageElement) return { w: source.naturalWidth, h: source.naturalHeight };
  return { w: source.width, h: source.height };
}

/** Zoom at which the whole photo fits inside the frame (zoom 1 = fills the frame). */
export function fitZoom(source: Drawable) {
  const { w, h } = sourceSize(source);
  if (!w || !h) return 1;
  return Math.min(FRAME_ASPECT / w, 1 / h) / Math.max(FRAME_ASPECT / w, 1 / h);
}

/**
 * Keeps the photo reachable: the image center can travel until the image edge meets the frame edge,
 * whether the photo is larger (zoomed in) or smaller (zoomed out) than the frame.
 */
export function clampTransform(source: Drawable, t: AlignTransform): AlignTransform {
  const { w, h } = sourceSize(source);
  if (!w || !h) return t;
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.zoom));
  const cover = Math.max(FRAME_ASPECT / w, 1 / h);
  const rad = (Math.abs(t.rotation) * Math.PI) / 180;
  // Bounding box of the rotated image, in frame units (frame = FRAME_ASPECT × 1).
  const iw = w * cover * zoom;
  const ih = h * cover * zoom;
  const boxW = iw * Math.cos(rad) + ih * Math.sin(rad);
  const boxH = iw * Math.sin(rad) + ih * Math.cos(rad);
  const maxX = Math.abs(boxW - FRAME_ASPECT) / 2 / FRAME_ASPECT;
  const maxY = Math.abs(boxH - 1) / 2;
  return {
    ...t,
    zoom,
    x: Math.min(maxX, Math.max(-maxX, t.x)),
    y: Math.min(maxY, Math.max(-maxY, t.y)),
  };
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Não foi possível carregar a imagem'));
    image.src = src;
  });
}

export async function loadFile(file: File) {
  const url = URL.createObjectURL(file);
  try {
    // Browsers apply EXIF orientation when decoding.
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ─── Quality ────────────────────────────────────────────────────────────────

const mipmaps = new WeakMap<object, HTMLCanvasElement[]>();

/**
 * Large downscales in a single drawImage alias and lose detail. We keep a chain of
 * half-size copies (mipmaps) and draw from the smallest one still ≥ the target size.
 */
function pickSource(source: Drawable, scale: number): { image: Drawable; factor: number } {
  if (source instanceof HTMLVideoElement || scale >= 0.5) return { image: source, factor: 1 };
  let chain = mipmaps.get(source);
  if (!chain) {
    chain = [];
    mipmaps.set(source, chain);
  }
  let current: Drawable = source;
  let factor = 1;
  let level = 0;
  while (scale / factor < 0.5) {
    let next = chain[level];
    if (!next) {
      const { w, h } = sourceSize(current);
      next = document.createElement('canvas');
      next.width = Math.max(1, Math.round(w / 2));
      next.height = Math.max(1, Math.round(h / 2));
      const ctx = next.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(current, 0, 0, next.width, next.height);
      chain[level] = next;
    }
    current = next;
    factor /= 2;
    level += 1;
  }
  return { image: current, factor };
}

const blurCache = new WeakMap<object, HTMLCanvasElement>();

/** Tiny copy of the photo: upscaled, it becomes a soft blurred backdrop (works in every browser). */
function blurBackdrop(source: Drawable) {
  const cached = source instanceof HTMLVideoElement ? undefined : blurCache.get(source);
  if (cached) return cached;
  const { w, h } = sourceSize(source);
  const tiny = document.createElement('canvas');
  tiny.width = 24;
  tiny.height = Math.max(1, Math.round((24 * h) / w));
  const ctx = tiny.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pickSource(source, 24 / w).image, 0, 0, tiny.width, tiny.height);
  if (!(source instanceof HTMLVideoElement)) blurCache.set(source, tiny);
  return tiny;
}

export type FrameFill = 'blur' | string;

/**
 * Draws the source "cover"-fitted in a W×H frame, then applies the user's pan/zoom/rotation/flip.
 * Areas left uncovered when zoomed out are filled with a blurred copy of the photo (or a color).
 */
export function drawAligned(
  ctx: CanvasRenderingContext2D,
  source: Drawable,
  transform: AlignTransform,
  width: number,
  height: number,
  fill: FrameFill = 'blur',
) {
  const { w, h } = sourceSize(source);
  if (!w || !h) return;
  const cover = Math.max(width / w, height / h);
  const scale = cover * transform.zoom;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fill === 'blur') {
    const backdrop = blurBackdrop(source);
    const backdropScale = Math.max(width / backdrop.width, height / backdrop.height) * 1.15;
    const bw = backdrop.width * backdropScale;
    const bh = backdrop.height * backdropScale;
    ctx.drawImage(backdrop, (width - bw) / 2, (height - bh) / 2, bw, bh);
    ctx.fillStyle = 'rgba(15, 2, 45, 0.18)';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, width, height);
  }

  const { image, factor } = pickSource(source, scale);
  ctx.translate(width / 2 + transform.x * width, height / 2 + transform.y * height);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  const s = scale / factor;
  ctx.scale(transform.flip ? -s : s, s);
  const { w: sw, h: sh } = sourceSize(image);
  ctx.drawImage(image, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();
}

export function renderAlignedCanvas(source: Drawable, transform: AlignTransform) {
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_WIDTH;
  canvas.height = OUTPUT_HEIGHT;
  drawAligned(canvas.getContext('2d')!, source, transform, OUTPUT_WIDTH, OUTPUT_HEIGHT);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.95) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar imagem'))),
      type,
      quality,
    ),
  );
}
