import { customAlphabet } from 'nanoid';
import { HttpError } from './errors.js';

// Short, URL-friendly, no look-alike characters (0/o, 1/l/i).
const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const makeId = customAlphabet(ALPHABET, 10);
export const makeSuffix = customAlphabet(ALPHABET, 6);

const ID_RE = new RegExp(`^[${ALPHABET}]{10}$`);
export function assertValidId(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new HttpError(404, 'Photo strip not found.');
}

export function cleanName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  if (name.length < 1 || name.length > 30) {
    throw new HttpError(400, 'Please enter a name between 1 and 30 characters.');
  }
  return name;
}

export type ImageType = { mime: 'image/jpeg' | 'image/png'; ext: 'jpg' | 'png' };

/** Check the actual file bytes, not just the client-supplied mimetype. */
export function sniffImage(buf: Buffer): ImageType | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', ext: 'png' };
  }
  return null;
}


// Keep in sync with frontend/src/lib/filters.ts and frontend/src/lib/templates.ts
export const FILTERS = ['normal', 'bw', 'noir', 'sepia', 'vintage', 'vivid', 'faded'] as const;
export const TEMPLATES = ['classic', 'noir', 'film', 'cream', 'starry', 'blush'] as const;

export function pickOption<T extends readonly string[]>(raw: unknown, allowed: T, fallback: T[number]): T[number] {
  return typeof raw === 'string' && (allowed as readonly string[]).includes(raw) ? (raw as T[number]) : fallback;
}

/** Layout id -> number of frames (photos per person). Keep in sync with frontend/src/lib/layouts.ts */
export const LAYOUTS = { strip: 4, single: 1, grid2: 4, grid3: 9 } as const;
export type LayoutId = keyof typeof LAYOUTS;
export const isLayoutId = (v: unknown): v is LayoutId => typeof v === 'string' && v in LAYOUTS;

export function assertPhotoCount(files: unknown, count: number): asserts files is Express.Multer.File[] {
  if (!Array.isArray(files) || files.length !== count) {
    throw new HttpError(400, `Exactly ${count} photo${count === 1 ? '' : 's'} required for this layout.`);
  }
}
