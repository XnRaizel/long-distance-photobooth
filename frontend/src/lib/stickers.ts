/**
 * Face props ("AR stickers"), positioned from MediaPipe face landmarks.
 * Drawn in raw (unmirrored) video pixel coordinates, onto a canvas that sits exactly over the video.
 * Props come in categories; you can wear one from each (e.g. crown + shades + blush + sparkles).
 */
export type StickerCategory = 'head' | 'eyes' | 'face' | 'extras';
export type StickerId =
  | 'tophat' | 'crown' | 'cap' | 'party' | 'bunny' | 'cat' | 'puppy' | 'flowers' | 'bow'
  | 'shades' | 'specs' | 'hearts' | 'stars' | 'heartshades'
  | 'stache' | 'blush' | 'clown' | 'whiskers' | 'kiss'
  | 'sparkles' | 'floathearts' | 'confetti';

export type Sticker = { id: StickerId; name: string; icon: string; category: StickerCategory };

export const STICKER_CATEGORIES: { id: StickerCategory; name: string }[] = [
  { id: 'head', name: 'Head' },
  { id: 'eyes', name: 'Eyes' },
  { id: 'face', name: 'Face' },
  { id: 'extras', name: 'Extras' },
];

export const STICKERS: Sticker[] = [
  { id: 'puppy', name: 'Puppy (open your mouth!)', icon: '🐶', category: 'head' },
  { id: 'bunny', name: 'Bunny ears', icon: '🐰', category: 'head' },
  { id: 'cat', name: 'Cat ears', icon: '🐱', category: 'head' },
  { id: 'crown', name: 'Crown', icon: '👑', category: 'head' },
  { id: 'tophat', name: 'Top hat', icon: '🎩', category: 'head' },
  { id: 'party', name: 'Party hat', icon: '🥳', category: 'head' },
  { id: 'flowers', name: 'Flower crown', icon: '🌸', category: 'head' },
  { id: 'cap', name: 'Cap', icon: '🧢', category: 'head' },
  { id: 'bow', name: 'Bow', icon: '🎀', category: 'head' },
  { id: 'shades', name: 'Shades', icon: '🕶️', category: 'eyes' },
  { id: 'heartshades', name: 'Heart shades', icon: '💖', category: 'eyes' },
  { id: 'specs', name: 'Specs', icon: '👓', category: 'eyes' },
  { id: 'hearts', name: 'Heart eyes', icon: '😍', category: 'eyes' },
  { id: 'stars', name: 'Star eyes', icon: '🤩', category: 'eyes' },
  { id: 'blush', name: 'Blush', icon: '😊', category: 'face' },
  { id: 'stache', name: 'Mustache', icon: '🥸', category: 'face' },
  { id: 'whiskers', name: 'Whiskers', icon: '😺', category: 'face' },
  { id: 'clown', name: 'Clown nose', icon: '🔴', category: 'face' },
  { id: 'kiss', name: 'Kiss mark', icon: '💋', category: 'face' },
  { id: 'sparkles', name: 'Sparkles', icon: '✨', category: 'extras' },
  { id: 'floathearts', name: 'Floating hearts', icon: '💕', category: 'extras' },
  { id: 'confetti', name: 'Confetti', icon: '🎉', category: 'extras' },
];

export type StickerSet = Partial<Record<StickerCategory, StickerId>>;
export const stickerList = (set: StickerSet) =>
  (['face', 'eyes', 'head', 'extras'] as StickerCategory[]).map((c) => set[c]).filter((s): s is StickerId => !!s);

type P = { x: number; y: number };
/** Key face points in pixels, plus head roll angle, eye distance (size unit) and mouth openness. */
export type FacePose = {
  eyeL: P; eyeR: P; eyeCL: P; eyeCR: P; forehead: P; nose: P; noseTip: P; lip: P; chin: P;
  cheekL: P; cheekR: P; angle: number; d: number; mouth: number;
};

type Landmark = { x: number; y: number };
const POINTS = ['eyeL', 'eyeR', 'eyeCL', 'eyeCR', 'forehead', 'nose', 'noseTip', 'lip', 'chin', 'cheekL', 'cheekR'] as const;

export function poseFromLandmarks(lm: Landmark[], w: number, h: number): FacePose {
  const p = (i: number): P => ({ x: lm[i].x * w, y: lm[i].y * h });
  const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const eyeL = p(33);
  const eyeR = p(263);
  const d = Math.hypot(eyeR.x - eyeL.x, eyeR.y - eyeL.y);
  const upper = p(13);
  const lower = p(14);
  return {
    eyeL,
    eyeR,
    eyeCL: mid(p(33), p(133)),
    eyeCR: mid(p(362), p(263)),
    forehead: p(10),
    nose: p(2),
    noseTip: p(4),
    lip: upper,
    chin: p(152),
    cheekL: p(50),
    cheekR: p(280),
    angle: Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x),
    d,
    mouth: Math.hypot(lower.x - upper.x, lower.y - upper.y) / d, // ~0 closed, >0.3 wide open
  };
}

/** Exponential smoothing so props don't jitter. */
export function smoothPose(prev: FacePose | null, next: FacePose, k = 0.55): FacePose {
  if (!prev) return next;
  const lerp = (a: number, b: number) => a + (b - a) * k;
  const out = { ...next, angle: lerp(prev.angle, next.angle), d: lerp(prev.d, next.d), mouth: lerp(prev.mouth, next.mouth) };
  for (const key of POINTS) out[key] = { x: lerp(prev[key].x, next[key].x), y: lerp(prev[key].y, next[key].y) };
  return out;
}

/* ---------- drawing helpers ---------- */

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function emoji(ctx: CanvasRenderingContext2D, char: string, x: number, y: number, size: number, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.font = `${Math.round(size)}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, 0, 0);
  ctx.restore();
}

/** Move to point, rotate with the head. Inside, +x runs from the left eye to the right eye and -y is "up" the head. */
function at(ctx: CanvasRenderingContext2D, p: P, angle: number, draw: () => void) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}

function shadow(ctx: CanvasRenderingContext2D, d: number) {
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = d * 0.08;
  ctx.shadowOffsetY = d * 0.03;
}

function ear(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, outer: string, inner: string, stroke: string, d: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  shadow(ctx, d);
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(2, d * 0.035);
  ctx.stroke();
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.12, rx * 0.5, ry * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function triangleEar(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, d: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  shadow(ctx, d);
  ctx.fillStyle = '#2b2522';
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, s * 0.35);
  ctx.quadraticCurveTo(-s * 0.2, -s * 0.9, 0, -s * 0.95);
  ctx.quadraticCurveTo(s * 0.2, -s * 0.9, s * 0.55, s * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#f2a7b6';
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.25);
  ctx.quadraticCurveTo(-s * 0.1, -s * 0.55, 0, -s * 0.6);
  ctx.quadraticCurveTo(s * 0.1, -s * 0.55, s * 0.3, s * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Deterministic pseudo-random from an index (stable confetti positions). */
const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ---------- props ---------- */

/** Draw one prop. `t` = time in seconds, for animated extras. */
export function drawSticker(ctx: CanvasRenderingContext2D, id: StickerId, f: FacePose, t = 0) {
  const { d, angle } = f;
  const eyes = { x: (f.eyeL.x + f.eyeR.x) / 2, y: (f.eyeL.y + f.eyeR.y) / 2 };
  ctx.save();
  switch (id) {
    /* Head */
    case 'tophat':
      at(ctx, f.forehead, angle, () => emoji(ctx, '🎩', 0, -0.95 * d, 2.5 * d));
      break;
    case 'crown':
      at(ctx, f.forehead, angle, () => emoji(ctx, '👑', 0, -0.7 * d, 1.9 * d));
      break;
    case 'cap':
      at(ctx, f.forehead, angle, () => emoji(ctx, '🧢', 0, -0.45 * d, 2.6 * d));
      break;
    case 'bow':
      at(ctx, f.forehead, angle, () => emoji(ctx, '🎀', 0.85 * d, -0.55 * d, 1.1 * d, 0.35));
      break;
    case 'flowers':
      at(ctx, f.forehead, angle, () => {
        const blooms = ['🌸', '🌼', '🌺', '🌷', '🌸', '🌼', '🌺'];
        blooms.forEach((b, i) => {
          const a = Math.PI * (0.12 + (0.76 * i) / (blooms.length - 1));
          emoji(ctx, b, -Math.cos(a) * 1.25 * d, -Math.sin(a) * 0.55 * d + 0.05 * d, 0.62 * d, (i - 3) * 0.15);
        });
      });
      break;
    case 'party':
      at(ctx, f.forehead, angle, () => {
        const w = 0.75 * d;
        const h = 1.7 * d;
        ctx.save();
        ctx.translate(0.25 * d, -0.35 * d);
        ctx.rotate(0.18);
        shadow(ctx, d);
        const g = ctx.createLinearGradient(-w, 0, w, 0);
        g.addColorStop(0, '#ff5d8f');
        g.addColorStop(1, '#ffb703');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.lineTo(0, -h);
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#ffffff';
        for (let i = 1; i <= 3; i++) {
          const y = -h * (i / 4);
          const half = w * (1 - i / 4);
          ctx.fillRect(-half, y - d * 0.04, half * 2, d * 0.08);
        }
        ctx.fillStyle = '#7b2cbf';
        ctx.beginPath();
        ctx.arc(0, -h, d * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      break;
    case 'bunny':
      at(ctx, f.forehead, angle, () => {
        for (const side of [-1, 1]) ear(ctx, side * 0.5 * d, -1.25 * d, 0.3 * d, 0.95 * d, side * 0.18, '#ffffff', '#f4a6b8', '#2a2a2a', d);
      });
      break;
    case 'cat':
      at(ctx, f.forehead, angle, () => {
        for (const side of [-1, 1]) triangleEar(ctx, side * 0.82 * d, -0.35 * d, 0.75 * d, side * 0.35, d);
      });
      break;
    case 'puppy':
      at(ctx, f.forehead, angle, () => {
        for (const side of [-1, 1]) ear(ctx, side * 1.05 * d, 0.05 * d, 0.38 * d, 0.8 * d, side * -0.45, '#8b5a2b', '#5c3a1a', '#3b250f', d);
      });
      at(ctx, f.noseTip, angle, () => {
        ctx.fillStyle = '#1c1412';
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.32 * d, 0.22 * d, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.ellipse(-0.09 * d, -0.08 * d, 0.09 * d, 0.05 * d, -0.4, 0, Math.PI * 2);
        ctx.fill();
      });
      if (f.mouth > 0.22) {
        // Tongue pops out when the mouth opens, growing with how wide it is.
        const len = Math.min(1.1, 0.35 + f.mouth * 1.6) * d;
        at(ctx, f.lip, angle, () => {
          ctx.fillStyle = '#ff6f91';
          ctx.strokeStyle = '#c2405f';
          ctx.lineWidth = Math.max(2, d * 0.03);
          ctx.beginPath();
          ctx.moveTo(-0.28 * d, 0.1 * d);
          ctx.lineTo(-0.28 * d, len * 0.75);
          ctx.quadraticCurveTo(-0.28 * d, len + 0.15 * d, 0, len + 0.15 * d);
          ctx.quadraticCurveTo(0.28 * d, len + 0.15 * d, 0.28 * d, len * 0.75);
          ctx.lineTo(0.28 * d, 0.1 * d);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, 0.2 * d);
          ctx.lineTo(0, len * 0.8);
          ctx.stroke();
        });
      }
      break;

    /* Eyes */
    case 'shades':
      at(ctx, eyes, angle, () => emoji(ctx, '🕶️', 0, 0.08 * d, 2.3 * d));
      break;
    case 'specs':
      at(ctx, eyes, angle, () => emoji(ctx, '👓', 0, 0.05 * d, 2.2 * d));
      break;
    case 'hearts':
      at(ctx, f.eyeCL, angle, () => emoji(ctx, '❤️', 0, 0, 0.85 * d));
      at(ctx, f.eyeCR, angle, () => emoji(ctx, '❤️', 0, 0, 0.85 * d));
      break;
    case 'stars': {
      const s = 0.85 * d * (1 + Math.sin(t * 6) * 0.06);
      at(ctx, f.eyeCL, angle, () => emoji(ctx, '⭐', 0, 0, s));
      at(ctx, f.eyeCR, angle, () => emoji(ctx, '⭐', 0, 0, s));
      break;
    }
    case 'heartshades':
      at(ctx, eyes, angle, () => {
        shadow(ctx, d);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 0.5 * d, 0.05 * d);
          const s = 0.48 * d;
          ctx.fillStyle = 'rgba(255, 64, 129, 0.88)';
          ctx.beginPath();
          ctx.moveTo(0, s * 0.75);
          ctx.bezierCurveTo(-s * 1.25, -s * 0.05, -s * 0.6, -s * 1.05, 0, -s * 0.4);
          ctx.bezierCurveTo(s * 0.6, -s * 1.05, s * 1.25, -s * 0.05, 0, s * 0.75);
          ctx.fill();
          ctx.restore();
        }
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#c2185b';
        ctx.lineWidth = Math.max(2, d * 0.05);
        ctx.beginPath();
        ctx.moveTo(-0.12 * d, -0.08 * d);
        ctx.quadraticCurveTo(0, -0.18 * d, 0.12 * d, -0.08 * d);
        ctx.stroke();
      });
      break;

    /* Face */
    case 'blush':
      for (const c of [f.cheekL, f.cheekR]) {
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 0.38 * d);
        g.addColorStop(0, 'rgba(255, 105, 135, 0.55)');
        g.addColorStop(1, 'rgba(255, 105, 135, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 0.38 * d, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'clown':
      at(ctx, f.noseTip, angle, () => {
        const r = 0.24 * d;
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ff7b7b');
        g.addColorStop(1, '#c1121f');
        shadow(ctx, d);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'whiskers':
      at(ctx, f.noseTip, angle, () => {
        ctx.strokeStyle = 'rgba(30,30,30,0.85)';
        ctx.lineWidth = Math.max(2, d * 0.025);
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          for (const k of [-1, 0, 1]) {
            ctx.beginPath();
            ctx.moveTo(side * 0.35 * d, 0.2 * d + k * 0.07 * d);
            ctx.quadraticCurveTo(side * 0.8 * d, 0.15 * d + k * 0.12 * d, side * 1.15 * d, 0.1 * d + k * 0.2 * d);
            ctx.stroke();
          }
        }
        ctx.fillStyle = '#f2a7b6';
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.14 * d, 0.1 * d, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'stache':
      at(ctx, { x: (f.nose.x + f.lip.x) / 2, y: (f.nose.y + f.lip.y) / 2 }, angle, () => {
        const w = 0.75 * d;
        const h = 0.28 * d;
        shadow(ctx, d);
        ctx.fillStyle = '#1b1310';
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.4);
        ctx.bezierCurveTo(w * 0.35, -h * 1.1, w * 0.85, -h * 0.6, w, h * 0.15);
        ctx.bezierCurveTo(w * 1.05, h * 0.5, w * 0.9, h * 0.55, w * 0.75, h * 0.35);
        ctx.bezierCurveTo(w * 0.5, h * 0.7, w * 0.2, h * 0.6, 0, h * 0.3);
        ctx.bezierCurveTo(-w * 0.2, h * 0.6, -w * 0.5, h * 0.7, -w * 0.75, h * 0.35);
        ctx.bezierCurveTo(-w * 0.9, h * 0.55, -w * 1.05, h * 0.5, -w, h * 0.15);
        ctx.bezierCurveTo(-w * 0.85, -h * 0.6, -w * 0.35, -h * 1.1, 0, -h * 0.4);
        ctx.fill();
      });
      break;
    case 'kiss':
      at(ctx, f.cheekR, angle, () => emoji(ctx, '💋', 0.05 * d, 0, 0.75 * d, 0.3));
      break;

    /* Extras (animated) */
    case 'sparkles':
      at(ctx, f.forehead, angle, () => {
        const tw = (o: number) => 1 + Math.sin(t * 4 + o) * 0.18;
        emoji(ctx, '✨', -1.35 * d, -1.0 * d, 0.9 * d * tw(0));
        emoji(ctx, '✨', 1.4 * d, -0.75 * d, 0.7 * d * tw(2));
        emoji(ctx, '⭐', 0.1 * d, -1.75 * d, 0.75 * d * tw(4));
      });
      break;
    case 'floathearts':
      at(ctx, f.forehead, angle, () => {
        for (let i = 0; i < 6; i++) {
          const phase = (t * 0.35 + i / 6) % 1; // 0..1 rising
          const side = i % 2 ? 1 : -1;
          const x = side * (1.35 + Math.sin(t * 2 + i) * 0.12) * d;
          const y = (0.9 - phase * 2.4) * d;
          ctx.globalAlpha = Math.sin(phase * Math.PI);
          emoji(ctx, i % 3 ? '💕' : '💗', x, y, (0.45 + rand(i) * 0.25) * d);
        }
        ctx.globalAlpha = 1;
      });
      break;
    case 'confetti':
      at(ctx, f.forehead, angle, () => {
        const colors = ['#ff5d8f', '#ffb703', '#3a86ff', '#8338ec', '#06d6a0'];
        for (let i = 0; i < 26; i++) {
          const fall = (t * (0.25 + rand(i) * 0.25) + rand(i + 50)) % 1;
          const x = (rand(i + 9) * 4 - 2) * d;
          const y = (-2.2 + fall * 4.2) * d;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(t * 3 + i);
          ctx.fillStyle = colors[i % colors.length];
          ctx.fillRect(-0.06 * d, -0.03 * d, 0.12 * d, 0.06 * d);
          ctx.restore();
        }
      });
      break;
  }
  ctx.restore();
}
