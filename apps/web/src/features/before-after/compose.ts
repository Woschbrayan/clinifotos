import { drawAligned, FRAME_ASPECT, type AlignTransform, type Drawable } from './canvas-utils';

/**
 * Before/after montage renderer. Photos are drawn straight from the original image with the
 * user's alignment (no intermediate resampling), so exports keep the full source quality.
 */

export type ExportFormat = 'original' | 'post-square' | 'post-portrait' | 'story' | 'landscape';
export type ExportTemplate = 'classic' | 'elegant' | 'minimal';
export type WatermarkMode = 'none' | 'corner' | 'center';
export type Direction = 'horizontal' | 'vertical';

export const EXPORT_FORMATS: Record<
  ExportFormat,
  { label: string; hint: string; size: [number, number] | null; direction: Direction }
> = {
  original: { label: 'Máxima qualidade', hint: 'Resolução total', size: null, direction: 'horizontal' },
  'post-portrait': { label: 'Post 4:5', hint: 'Instagram feed', size: [1080, 1350], direction: 'horizontal' },
  'post-square': {
    label: 'Post 1:1',
    hint: 'Instagram / Facebook',
    size: [1080, 1080],
    direction: 'horizontal',
  },
  story: { label: 'Story 9:16', hint: 'Stories, Reels, Status', size: [1080, 1920], direction: 'vertical' },
  landscape: {
    label: 'Paisagem 16:9',
    hint: 'WhatsApp, apresentações',
    size: [1920, 1080],
    direction: 'horizontal',
  },
};

export const EXPORT_TEMPLATES: Record<ExportTemplate, string> = {
  classic: 'Clássico',
  elegant: 'Elegante',
  minimal: 'Minimalista',
};

/** Social formats are rendered at 2× their nominal size so the platforms downscale (never upscale). */
const SOCIAL_SCALE = 2;
/** Height of each photo cell in "original" format. */
const ORIGINAL_CELL_HEIGHT = 2000;

export interface ComposeSide {
  source: Drawable;
  transform: AlignTransform;
  label: string;
  caption?: string;
}

export interface ComposeOptions {
  before: ComposeSide;
  after: ComposeSide;
  format: ExportFormat;
  template: ExportTemplate;
  direction: Direction;
  /** Classic template only: frame thickness (0–32) and color. */
  borderWidth: number;
  borderColor: string;
  showLabels: boolean;
  title?: string;
  branding: { enabled: boolean; logo: HTMLImageElement | null; text?: string };
  watermark: { mode: WatermarkMode; opacity: number; white: boolean };
  /** < 1 renders a smaller copy for live previews. */
  scale?: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Metrics {
  margin: number;
  gap: number;
  radius: number;
  header: number;
  footer: number;
  /** Space under each photo for the label (minimal template). */
  caption: number;
}

function metrics(o: ComposeOptions, u: number): Metrics {
  const hasFooter = o.branding.enabled && Boolean(o.branding.logo || o.branding.text);
  const hasTitle = Boolean(o.title?.trim());
  switch (o.template) {
    case 'elegant':
      return {
        margin: 5 * u,
        gap: 2.5 * u,
        radius: 2.4 * u,
        header: hasTitle ? 11 * u : 2 * u,
        footer: hasFooter ? 10 * u : 0,
        caption: 0,
      };
    case 'minimal':
      return {
        margin: 4 * u,
        gap: 2.5 * u,
        radius: 0.8 * u,
        header: hasTitle ? 9 * u : 0,
        footer: hasFooter ? 8 * u : 0,
        caption: o.showLabels ? 7 * u : 0,
      };
    default: {
      const border = (o.borderWidth / 5) * u;
      return {
        margin: border,
        gap: border,
        radius: 0,
        header: hasTitle ? 9 * u : 0,
        footer: hasFooter ? 9 * u : 0,
        caption: 0,
      };
    }
  }
}

/** Computes canvas size, the two photo cells and the unit (1% of the reference side). */
function layout(o: ComposeOptions) {
  const scale = o.scale ?? 1;
  const horizontal = o.direction === 'horizontal';
  const fixed = EXPORT_FORMATS[o.format].size;

  if (!fixed) {
    // Free size: cells keep the 4:5 aligned frame at full resolution.
    const ch = ORIGINAL_CELL_HEIGHT * scale;
    const cw = ch * FRAME_ASPECT;
    const u = (horizontal ? ch : cw) / 100;
    const m = metrics(o, u);
    const width = horizontal ? cw * 2 + m.gap + m.margin * 2 : cw + m.margin * 2;
    const height =
      m.header + m.footer + m.margin * 2 + (horizontal ? ch + m.caption : ch * 2 + m.gap + m.caption * 2);
    const top = m.margin + m.header;
    const cells: [Rect, Rect] = horizontal
      ? [
          { x: m.margin, y: top, w: cw, h: ch },
          { x: m.margin + cw + m.gap, y: top, w: cw, h: ch },
        ]
      : [
          { x: m.margin, y: top, w: cw, h: ch },
          { x: m.margin, y: top + ch + m.caption + m.gap, w: cw, h: ch },
        ];
    return { width: Math.round(width), height: Math.round(height), u, m, cells };
  }

  const width = fixed[0] * SOCIAL_SCALE * scale;
  const height = fixed[1] * SOCIAL_SCALE * scale;
  const u = Math.min(width, height) / 100;
  const m = metrics(o, u);
  const areaX = m.margin;
  const areaY = m.margin + m.header;
  const areaW = width - m.margin * 2;
  const areaH = height - m.margin * 2 - m.header - m.footer;
  const cells: [Rect, Rect] = horizontal
    ? [
        { x: areaX, y: areaY, w: (areaW - m.gap) / 2, h: areaH - m.caption },
        { x: areaX + (areaW + m.gap) / 2, y: areaY, w: (areaW - m.gap) / 2, h: areaH - m.caption },
      ]
    : [
        { x: areaX, y: areaY, w: areaW, h: (areaH - m.gap) / 2 - m.caption },
        {
          x: areaX,
          y: areaY + (areaH + m.gap) / 2,
          w: areaW,
          h: (areaH - m.gap) / 2 - m.caption,
        },
      ];
  return { width: Math.round(width), height: Math.round(height), u, m, cells };
}

function roundedRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  ctx.beginPath();
  if (radius > 0) ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  else ctx.rect(r.x, r.y, r.w, r.h);
}

/**
 * Draws the aligned photo so the 4:5 frame the user aligned covers the cell (centered).
 * Cells with another aspect ratio crop the frame edges but keep the face exactly where it was placed.
 */
function drawCell(ctx: CanvasRenderingContext2D, side: ComposeSide, cell: Rect, radius: number) {
  const frameScale = Math.max(cell.w / FRAME_ASPECT, cell.h);
  const fw = FRAME_ASPECT * frameScale;
  const fh = frameScale;
  ctx.save();
  roundedRect(ctx, cell, radius);
  ctx.clip();
  ctx.translate(cell.x + (cell.w - fw) / 2, cell.y + (cell.h - fh) / 2);
  drawAligned(ctx, side.source, side.transform, fw, fh);
  ctx.restore();
}

const FONT = 'Outfit, "Neulis Neue", sans-serif';

function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  caption: string | undefined,
  x: number,
  y: number,
  u: number,
  style: { bg: string; fg: string; sub: string; align: 'left' | 'center' },
) {
  const titleFont = `600 ${2.4 * u}px ${FONT}`;
  const captionFont = `400 ${1.6 * u}px ${FONT}`;
  ctx.font = titleFont;
  let width = ctx.measureText(text).width;
  if (caption) {
    ctx.font = captionFont;
    width = Math.max(width, ctx.measureText(caption).width);
  }
  const padX = 1.8 * u;
  const boxW = width + padX * 2;
  const boxH = caption ? 6.4 * u : 4.2 * u;
  const left = style.align === 'center' ? x - boxW / 2 : x;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 2, 45, 0.25)';
  ctx.shadowBlur = 1.5 * u;
  ctx.fillStyle = style.bg;
  ctx.beginPath();
  ctx.roundRect(left, y, boxW, boxH, boxH / 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = style.fg;
  ctx.font = titleFont;
  ctx.fillText(text, left + boxW / 2, y + (caption ? 2.9 * u : 2.95 * u));
  if (caption) {
    ctx.font = captionFont;
    ctx.fillStyle = style.sub;
    ctx.fillText(caption, left + boxW / 2, y + 5.2 * u);
  }
  ctx.textAlign = 'left';
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  o: ComposeOptions,
  cells: [Rect, Rect],
  u: number,
  m: Metrics,
) {
  const sides = [o.before, o.after];
  cells.forEach((cell, index) => {
    const side = sides[index]!;
    if (o.template === 'elegant') {
      pill(ctx, side.label, side.caption, cell.x + cell.w / 2, cell.y + cell.h - 8.4 * u, u, {
        bg: 'rgba(255,255,255,0.94)',
        fg: '#0f022d',
        sub: 'rgba(15,2,45,0.6)',
        align: 'center',
      });
    } else if (o.template === 'minimal') {
      const y = cell.y + cell.h + m.caption * 0.55;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f022d';
      ctx.font = `600 ${2.3 * u}px ${FONT}`;
      ctx.fillText(side.label, cell.x + cell.w / 2, y);
      if (side.caption) {
        ctx.fillStyle = 'rgba(15,2,45,0.55)';
        ctx.font = `400 ${1.6 * u}px ${FONT}`;
        ctx.fillText(side.caption, cell.x + cell.w / 2, y + 2.6 * u);
      }
      ctx.textAlign = 'left';
    } else {
      pill(ctx, side.label, side.caption, cell.x + 2 * u, cell.y + 2 * u, u, {
        bg: 'rgba(15, 2, 45, 0.72)',
        fg: '#ffffff',
        sub: 'rgba(255,255,255,0.78)',
        align: 'left',
      });
    }
  });
}

const whiteLogoCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

/** White silhouette of the logo (keeps its alpha), readable over any photo. */
function whiteLogo(logo: HTMLImageElement) {
  const cached = whiteLogoCache.get(logo);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = logo.naturalWidth;
  canvas.height = logo.naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(logo, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  whiteLogoCache.set(logo, canvas);
  return canvas;
}

function drawWatermark(ctx: CanvasRenderingContext2D, o: ComposeOptions, cells: [Rect, Rect], u: number) {
  const { mode, opacity, white } = o.watermark;
  if (mode === 'none') return;
  const logo = o.branding.logo;
  const text = o.branding.text;
  if (!logo && !text) return;

  for (const cell of cells) {
    ctx.save();
    roundedRect(ctx, cell, 0);
    ctx.clip();
    ctx.globalAlpha = mode === 'center' ? opacity * 0.6 : opacity;
    const maxW = cell.w * (mode === 'center' ? 0.55 : 0.24);
    const maxH = cell.h * (mode === 'center' ? 0.3 : 0.1);

    if (logo) {
      const image = white ? whiteLogo(logo) : logo;
      const ratio = logo.naturalWidth / logo.naturalHeight;
      const w = Math.min(maxW, maxH * ratio);
      const h = w / ratio;
      const x = mode === 'center' ? cell.x + (cell.w - w) / 2 : cell.x + cell.w - w - 2.5 * u;
      // Corner mark sits top-right: labels use the top-left (classic) or the bottom (elegant/minimal).
      const y = mode === 'center' ? cell.y + (cell.h - h) / 2 : cell.y + 2.5 * u;
      if (white) {
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = u;
      }
      ctx.drawImage(image, x, y, w, h);
    } else if (text) {
      const size = mode === 'center' ? 5 * u : 2.2 * u;
      ctx.font = `600 ${size}px ${FONT}`;
      ctx.fillStyle = white ? '#ffffff' : '#0f022d';
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = u;
      ctx.textBaseline = 'middle';
      if (mode === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(text, cell.x + cell.w / 2, cell.y + cell.h / 2);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(text, cell.x + cell.w - 2.5 * u, cell.y + 3.5 * u);
      }
    }
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawBackground(ctx: CanvasRenderingContext2D, o: ComposeOptions, width: number, height: number) {
  if (o.template === 'elegant') {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#0f022d');
    gradient.addColorStop(0.55, '#2b1773');
    gradient.addColorStop(1, '#4e2bcd');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width, height, 0, width, height, Math.max(width, height) * 0.7);
    glow.addColorStop(0, 'rgba(144, 91, 244, 0.55)');
    glow.addColorStop(1, 'rgba(144, 91, 244, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = o.template === 'minimal' ? '#ffffff' : o.borderColor;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawHeader(ctx: CanvasRenderingContext2D, o: ComposeOptions, width: number, u: number, m: Metrics) {
  const title = o.title?.trim();
  if (!title) return;
  const dark = o.template === 'elegant' || isDark(o.template === 'classic' ? o.borderColor : '#ffffff');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = dark ? '#ffffff' : '#0f022d';
  ctx.font = `${o.template === 'elegant' ? 300 : 500} ${4 * u}px ${FONT}`;
  ctx.fillText(title, width / 2, m.margin + m.header / 2 - (o.template === 'elegant' ? 0.5 * u : 0));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  o: ComposeOptions,
  width: number,
  height: number,
  u: number,
  m: Metrics,
) {
  const { enabled, logo, text } = o.branding;
  if (!enabled || (!logo && !text) || !m.footer) return;
  const centerY = o.template === 'classic' ? height - m.footer / 2 : height - m.margin - m.footer / 2;

  if (o.template === 'classic') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, height - m.footer, width, m.footer);
  }

  const logoH = m.footer * (o.template === 'elegant' ? 0.5 : 0.56);
  const logoW = logo ? (logo.naturalWidth / logo.naturalHeight) * logoH : 0;
  const fontSize = 2.3 * u;
  ctx.font = `500 ${fontSize}px ${FONT}`;
  const textW = text ? ctx.measureText(text).width : 0;
  const gap = logo && text ? 1.6 * u : 0;
  const contentW = logoW + gap + textW;
  let x = o.template === 'classic' ? 3 * u : (width - contentW) / 2;

  if (logo) {
    if (o.template === 'elegant') {
      // White pill behind the logo keeps dark logos readable on the purple background.
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.roundRect(x - 1.2 * u, centerY - logoH / 2 - 0.9 * u, logoW + 2.4 * u, logoH + 1.8 * u, u);
      ctx.fill();
    }
    ctx.drawImage(logo, x, centerY - logoH / 2, logoW, logoH);
    x += logoW + gap + (o.template === 'elegant' ? 1.2 * u : 0);
  }
  if (text) {
    ctx.fillStyle = o.template === 'elegant' ? '#ffffff' : '#0f022d';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, centerY);
    ctx.textBaseline = 'alphabetic';
  }
}

function isDark(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

export function composeBeforeAfter(o: ComposeOptions) {
  const { width, height, u, m, cells } = layout(o);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  drawBackground(ctx, o, width, height);
  drawHeader(ctx, o, width, u, m);

  const sides = [o.before, o.after];
  cells.forEach((cell, index) => {
    if (o.template === 'elegant') {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 3 * u;
      ctx.shadowOffsetY = u;
      ctx.fillStyle = '#0f022d';
      roundedRect(ctx, cell, m.radius);
      ctx.fill();
      ctx.restore();
    }
    drawCell(ctx, sides[index]!, cell, m.radius);
  });

  drawWatermark(ctx, o, cells, u);
  if (o.showLabels) drawLabels(ctx, o, cells, u, m);
  drawFooter(ctx, o, width, height, u, m);
  return canvas;
}

/** Makes sure the brand font is ready before rasterizing text into the canvas. */
export async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load(`300 40px Outfit`),
      document.fonts.load(`400 40px Outfit`),
      document.fonts.load(`500 40px Outfit`),
      document.fonts.load(`600 40px Outfit`),
    ]);
  } catch {
    // Falls back to the system font.
  }
}
