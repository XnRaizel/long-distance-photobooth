/** Each person's half of a frame: 3:4 portrait, under 600px wide. */
export const HALF_W = 450;
export const HALF_H = 600;

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), type, quality),
  );
}

/**
 * Grab the current video frame (+ any face props): center-crop to 3:4, mirror (selfie view), JPEG @ 0.8.
 * Stored in color; the chosen look is applied when the strip is built, so it can be changed anytime.
 */
export async function captureHalf(video: HTMLVideoElement, overlay?: HTMLCanvasElement | null): Promise<Blob> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error('Camera is not ready yet.');

  const target = HALF_W / HALF_H;
  let sw = vw;
  let sh = vh;
  if (vw / vh > target) sw = vh * target;
  else sh = vw / target;

  const canvas = document.createElement('canvas');
  canvas.width = HALF_W;
  canvas.height = HALF_H;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(HALF_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, HALF_W, HALF_H);
  // Props overlay is drawn in the same (raw video) coordinates, so the same crop + mirror lines it up.
  if (overlay && overlay.width === vw && overlay.height === vh) {
    ctx.drawImage(overlay, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, HALF_W, HALF_H);
  }
  return canvasToBlob(canvas, 'image/jpeg', 0.8);
}

const cache = new Map<string, Promise<HTMLImageElement>>();

/** Load (and cache) an image. Remote images use CORS so they don't "taint" canvases. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = cache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => {
        cache.delete(src);
        reject(new Error('Could not load a photo. Check your connection and try again.'));
      };
      img.src = src;
    });
    cache.set(src, p);
  }
  return p;
}
