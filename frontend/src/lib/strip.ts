import { applyFilter, type FilterId } from './filters';
import { HALF_H, HALF_W, canvasToBlob, loadImage } from './image';
import { getLayout, type LayoutId } from './layouts';
import { getTemplate, type Template, type TemplateId } from './templates';

const FRAME_W = HALF_W * 2;

function grid(layout: LayoutId) {
  const l = getLayout(layout);
  return { count: l.count, cols: l.cols, rows: Math.ceil(l.count / l.cols) };
}

export function stripSize(t: Template, layout: LayoutId = 'strip') {
  const { cols, rows } = grid(layout);
  return {
    w: t.padX * 2 + cols * FRAME_W + (cols - 1) * t.gap,
    h: t.padTop + rows * HALF_H + (rows - 1) * t.gap + t.footer,
  };
}

export function formatStripDate(d: Date) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
}

/* ---------- shapes ---------- */

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (r <= 0) return ctx.rect(x, y, w, h);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 4-point star, same shape as the <Star /> icon. */
export function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const k = 0.21;
  const pts: [number, number][] = [
    [0, -r], [r * k, -r * k], [r, 0], [r * k, r * k],
    [0, r], [-r * k, r * k], [-r, 0], [-r * k, -r * k],
  ];
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y)));
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35);
  ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.35, cx - s * 0.45, cy - s * 1.05, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.45, cy - s * 1.05, cx + s * 1.1, cy - s * 0.35, cx, cy + s * 0.35);
  ctx.closePath();
  ctx.fill();
}

/** Deterministic randomness so decorations look the same every time. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- fonts ---------- */

const FONTS = {
  bold: (px: number) => `${px}px Anton, Impact, sans-serif`,
  serif: (px: number) => `italic ${px}px "Instrument Serif", Georgia, serif`,
  mono: (px: number) => `700 ${px}px "Space Mono", "Courier New", monospace`,
  script: (px: number) => `700 ${px}px Caveat, "Comic Sans MS", cursive`,
  body: (px: number) => `600 ${px}px Inter, Arial, sans-serif`,
};

export async function loadStripFonts() {
  await Promise.all(
    [FONTS.bold(72), FONTS.serif(80), FONTS.mono(30), FONTS.script(90), FONTS.body(24)].map((f) => document.fonts.load(f)),
  ).catch(() => {});
}

/* ---------- drawing ---------- */

export type StripInput = {
  photosA: (CanvasImageSource | null)[];
  photosB: (CanvasImageSource | null)[];
  nameA: string;
  nameB: string;
  date: Date;
  filter: FilterId;
  template: TemplateId;
  layout: LayoutId;
};

/** Draw one half-photo (cover-fit) with the look applied. `res` = pixel scale for the offscreen buffer. */
function filteredHalf(img: CanvasImageSource | null, filter: FilterId, res: number, placeholder: string) {
  const w = Math.max(1, Math.round(HALF_W * res));
  const h = Math.max(1, Math.round(HALF_H * res));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  if (img) {
    const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
    const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
    const scale = Math.max(w / iw, h / ih);
    ctx.drawImage(img, (w - iw * scale) / 2, (h - ih * scale) / 2, iw * scale, ih * scale);
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, placeholder);
    g.addColorStop(1, '#5b6b7d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  applyFilter(ctx, w, h, filter);
  return c;
}

function fitFont(ctx: CanvasRenderingContext2D, font: (px: number) => string, measure: (px: number) => number, maxW: number, start: number) {
  let px = start;
  while (px > 20) {
    ctx.font = font(px);
    if (measure(px) <= maxW) break;
    px -= 4;
  }
  ctx.font = font(px);
  return px;
}

function drawFooter(ctx: CanvasRenderingContext2D, t: Template, input: StripInput, top: number, w: number) {
  const maxW = Math.min(w - t.padX * 2 - 40, 1400);
  const cx = w / 2;
  ctx.fillStyle = t.ink;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const date = formatStripDate(input.date);
  let baseline: number;

  if (t.footerStyle === 'bold' || t.footerStyle === 'script') {
    const bold = t.footerStyle === 'bold';
    const font = bold ? FONTS.bold : FONTS.script;
    const a = bold ? input.nameA.toUpperCase() : input.nameA;
    const b = bold ? input.nameB.toUpperCase() : input.nameB;
    const iconW = (px: number) => px * (bold ? 0.64 : 0.7);
    const gapW = (px: number) => px * 0.3;
    const px = fitFont(ctx, font, (p) => ctx.measureText(a).width + ctx.measureText(b).width + iconW(p) + gapW(p) * 2, maxW, bold ? 72 : 96);
    const total = ctx.measureText(a).width + ctx.measureText(b).width + iconW(px) + gapW(px) * 2;
    baseline = top + 36 + px * 0.85;
    let x = cx - total / 2;
    ctx.fillText(a, x, baseline);
    x += ctx.measureText(a).width + gapW(px);
    if (bold) drawStar(ctx, x + iconW(px) / 2, baseline - px * 0.36, iconW(px) / 2);
    else drawHeart(ctx, x + iconW(px) / 2, baseline - px * 0.25, iconW(px) * 0.5);
    x += iconW(px) + gapW(px);
    ctx.fillText(b, x, baseline);
  } else if (t.footerStyle === 'serif') {
    const text = `${input.nameA} & ${input.nameB}`;
    const px = fitFont(ctx, FONTS.serif, () => ctx.measureText(text).width, maxW, 92);
    ctx.textAlign = 'center';
    baseline = top + 40 + px * 0.8;
    ctx.fillText(text, cx, baseline);
  } else {
    const text = `${input.nameA} × ${input.nameB}`.toUpperCase();
    const px = fitFont(ctx, FONTS.mono, () => ctx.measureText(text).width, maxW, 44);
    ctx.textAlign = 'center';
    baseline = top + 30 + px;
    ctx.fillText(text, cx, baseline);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = t.muted;
  ctx.font = t.footerStyle === 'mono' ? FONTS.mono(22) : FONTS.body(22);
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  c.letterSpacing = '3px';
  const sub = t.footerStyle === 'mono' ? `PHOTOBOOTH 400  ▸  ${date}` : `${date}  ·  LONG-DISTANCE PHOTOBOOTH`;
  ctx.fillText(sub, cx, baseline + 54);
  c.letterSpacing = '0px';
}

function decorateBefore(ctx: CanvasRenderingContext2D, t: Template, w: number, h: number) {
  if (t.decoration === 'film') {
    ctx.fillStyle = '#e9e2d0';
    for (let y = 22; y < h - 30; y += 54) {
      roundRect(ctx, 26, y, 38, 26, 5);
      ctx.fill();
      roundRect(ctx, w - 64, y, 38, 26, 5);
      ctx.fill();
    }
  } else if (t.decoration === 'stars') {
    const rnd = seeded(7);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 140; i++) {
      ctx.globalAlpha = 0.25 + rnd() * 0.6;
      drawStar(ctx, rnd() * w, rnd() * h, 2 + rnd() * (i % 9 === 0 ? 14 : 5));
    }
    ctx.globalAlpha = 1;
  } else if (t.decoration === 'hearts') {
    const rnd = seeded(11);
    ctx.fillStyle = '#e88f9c';
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.35 + rnd() * 0.4;
      drawHeart(ctx, rnd() * w, rnd() * h, 6 + rnd() * 12);
    }
    ctx.globalAlpha = 1;
  }
}

function decorateFrame(ctx: CanvasRenderingContext2D, t: Template, i: number, x: number, y: number) {
  if (t.decoration === 'film') {
    ctx.fillStyle = t.ink;
    ctx.font = FONTS.mono(20);
    ctx.textAlign = 'left';
    ctx.fillText(`▸ ${String(i + 1).padStart(2, '0')}A`, x, y - 10);
  } else if (t.decoration === 'stars') {
    ctx.fillStyle = '#ffffff';
    drawStar(ctx, x + FRAME_W - 6, y + 6, i % 2 ? 22 : 30);
    drawStar(ctx, x + 8, y + HALF_H - 8, i % 2 ? 16 : 12);
  }
}

/**
 * Draw a full strip onto ctx at base resolution (call ctx.scale() first for thumbnails).
 * `res` controls the resolution of the filtered photos (1 = full size).
 */
export function drawStrip(ctx: CanvasRenderingContext2D, input: StripInput, res = 1) {
  const t = getTemplate(input.template);
  const { w, h } = stripSize(t, input.layout);
  const { count, cols, rows } = grid(input.layout);
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, w, h);
  decorateBefore(ctx, t, w, h);

  for (let i = 0; i < count; i++) {
    const x = t.padX + (i % cols) * (FRAME_W + t.gap);
    const y = t.padTop + Math.floor(i / cols) * (HALF_H + t.gap);
    ctx.save();
    roundRect(ctx, x, y, FRAME_W, HALF_H, t.radius);
    ctx.clip();
    ctx.drawImage(filteredHalf(input.photosA[i] ?? null, input.filter, res, '#c9b8a6'), x, y, HALF_W, HALF_H);
    ctx.drawImage(filteredHalf(input.photosB[i] ?? null, input.filter, res, '#8fa3b8'), x + HALF_W, y, HALF_W, HALF_H);
    ctx.restore();
    if (t.frameStroke) {
      ctx.strokeStyle = t.frameStroke;
      ctx.lineWidth = 3;
      roundRect(ctx, x - 8, y - 8, FRAME_W + 16, HALF_H + 16, t.radius);
      ctx.stroke();
    }
    decorateFrame(ctx, t, i, x, y);
  }
  drawFooter(ctx, t, input, t.padTop + HALF_H * rows + t.gap * (rows - 1), w);
}

type BuildOpts = Omit<StripInput, 'photosA' | 'photosB'> & { photosA: string[]; photosB: string[] };

/** PNG of the finished strip. Big grids are scaled down so the file stays a reasonable size. */
export async function buildStrip(opts: BuildOpts): Promise<Blob> {
  const [imgsA, imgsB] = await Promise.all([Promise.all(opts.photosA.map(loadImage)), Promise.all(opts.photosB.map(loadImage)), loadStripFonts()]);
  const { w, h } = stripSize(getTemplate(opts.template), opts.layout);
  const scale = Math.min(1, 2000 / w, 2800 / h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  drawStrip(ctx, { ...opts, photosA: imgsA, photosB: imgsB }, scale);
  return canvasToBlob(canvas, 'image/png');
}
