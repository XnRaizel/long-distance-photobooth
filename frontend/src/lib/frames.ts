import { applyFilter, type FilterId } from './filters';
import { HALF_H, HALF_W, canvasToBlob, loadImage } from './image';

/** One frame (A's half + B's half side by side) with the look applied, as a JPEG. */
export async function renderFrame(photoA: string, photoB: string, filter: FilterId): Promise<Blob> {
  const [a, b] = await Promise.all([loadImage(photoA), loadImage(photoB)]);
  const canvas = document.createElement('canvas');
  canvas.width = HALF_W * 2;
  canvas.height = HALF_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(a, 0, 0, HALF_W, HALF_H);
  ctx.drawImage(b, HALF_W, 0, HALF_W, HALF_H);
  applyFilter(ctx, canvas.width, canvas.height, filter);
  return canvasToBlob(canvas, 'image/jpeg', 0.92);
}

/** All frames (+ the strip, if given) in one .zip. fflate is loaded only when needed. */
export async function zipFrames(frames: { name: string; blob: Blob }[]): Promise<Blob> {
  const { zipSync } = await import('fflate');
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of frames) entries[f.name] = [new Uint8Array(await f.blob.arrayBuffer()), { level: 0 }]; // images are already compressed
  return new Blob([zipSync(entries) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}
