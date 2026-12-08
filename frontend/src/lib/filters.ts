/**
 * Photo looks. Each is a list of CSS filter primitives, so the SAME definition drives:
 *  - the live preview (CSS `filter`, GPU, instant), and
 *  - the exported strip (pixel math per the CSS Filter Effects spec, works in every browser).
 * Keep ids in sync with backend/src/validation.ts.
 */
export type FilterId = 'normal' | 'bw' | 'noir' | 'sepia' | 'vintage' | 'vivid' | 'faded';
type Op = ['grayscale' | 'sepia' | 'saturate' | 'contrast' | 'brightness', number];

export const FILTERS: { id: FilterId; name: string; ops: Op[] }[] = [
  { id: 'bw', name: 'B&W', ops: [['grayscale', 1], ['contrast', 1.25]] },
  { id: 'normal', name: 'Normal', ops: [] },
  { id: 'noir', name: 'Noir', ops: [['grayscale', 1], ['contrast', 1.7], ['brightness', 0.92]] },
  { id: 'sepia', name: 'Sepia', ops: [['sepia', 0.9], ['contrast', 1.1], ['brightness', 1.02]] },
  { id: 'vintage', name: 'Vintage', ops: [['sepia', 0.35], ['saturate', 0.8], ['contrast', 0.88], ['brightness', 1.08]] },
  { id: 'vivid', name: 'Vivid', ops: [['saturate', 1.55], ['contrast', 1.12]] },
  { id: 'faded', name: 'Faded', ops: [['contrast', 0.78], ['brightness', 1.12], ['saturate', 0.65]] },
];

export const isFilterId = (v: unknown): v is FilterId => FILTERS.some((f) => f.id === v);
const opsOf = (id: FilterId) => FILTERS.find((f) => f.id === id)?.ops ?? [];

export function filterCss(id: FilterId): string {
  const ops = opsOf(id);
  return ops.length ? ops.map(([name, v]) => `${name}(${v})`).join(' ') : 'none';
}

/** 3x3 color matrix + offset (0..255 space) for one primitive. */
function affine([name, a]: Op): { m: number[]; o: number } {
  const i = 1 - a;
  switch (name) {
    case 'grayscale':
      return {
        m: [0.2126 + 0.7874 * i, 0.7152 - 0.7152 * i, 0.0722 - 0.0722 * i,
            0.2126 - 0.2126 * i, 0.7152 + 0.2848 * i, 0.0722 - 0.0722 * i,
            0.2126 - 0.2126 * i, 0.7152 - 0.7152 * i, 0.0722 + 0.9278 * i],
        o: 0,
      };
    case 'sepia':
      return {
        m: [0.393 + 0.607 * i, 0.769 - 0.769 * i, 0.189 - 0.189 * i,
            0.349 - 0.349 * i, 0.686 + 0.314 * i, 0.168 - 0.168 * i,
            0.272 - 0.272 * i, 0.534 - 0.534 * i, 0.131 + 0.869 * i],
        o: 0,
      };
    case 'saturate':
      return {
        m: [0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a,
            0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a,
            0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a],
        o: 0,
      };
    case 'contrast':
      return { m: [a, 0, 0, 0, a, 0, 0, 0, a], o: 127.5 * (1 - a) };
    case 'brightness':
      return { m: [a, 0, 0, 0, a, 0, 0, 0, a], o: 0 };
  }
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Apply a look to the pixels already drawn on ctx. */
export function applyFilter(ctx: CanvasRenderingContext2D, w: number, h: number, id: FilterId) {
  const steps = opsOf(id).map(affine);
  if (!steps.length) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let p = 0; p < d.length; p += 4) {
    let r = d[p], g = d[p + 1], b = d[p + 2];
    for (const { m, o } of steps) {
      const nr = clamp(m[0] * r + m[1] * g + m[2] * b + o);
      const ng = clamp(m[3] * r + m[4] * g + m[5] * b + o);
      const nb = clamp(m[6] * r + m[7] * g + m[8] * b + o);
      r = nr; g = ng; b = nb;
    }
    d[p] = r; d[p + 1] = g; d[p + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
}
