import { useEffect, useRef } from 'react';
import { FILTERS, filterCss, type FilterId } from '../lib/filters';
import { loadImage } from '../lib/image';
import { LAYOUTS, getLayout, type LayoutId } from '../lib/layouts';
import { TIMER_OPTIONS } from '../lib/prefs';
import { STICKERS, STICKER_CATEGORIES, type StickerSet } from '../lib/stickers';
import { drawStrip, loadStripFonts, stripSize } from '../lib/strip';
import { TEMPLATES, getTemplate, type TemplateId } from '../lib/templates';

/** A colorful sample so every look is visibly different, even before the camera starts. */
const SWATCH = 'linear-gradient(135deg, #f7c59f 0%, #ef6f6c 35%, #6aa9e9 70%, #3d348b 100%)';

export function FilterPicker({ value, onChange }: { value: FilterId; onChange: (f: FilterId) => void }) {
  return (
    <div role="radiogroup" aria-label="Photo look" className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible">
      {FILTERS.map((f) => {
        const active = f.id === value;
        return (
          <button
            key={f.id}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(f.id)}
            className="group flex shrink-0 flex-col items-center gap-1.5"
          >
            <span
              className={`h-12 w-12 rounded-full ring-offset-2 ring-offset-paper transition group-active:scale-90 ${active ? 'ring-2 ring-ink' : 'ring-1 ring-ink/15 group-hover:ring-ink/40'}`}
              style={{ background: SWATCH, filter: filterCss(f.id) }}
            />
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${active ? 'text-ink' : 'text-ink/55'}`}>{f.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TimerPicker({ value, onChange }: { value: number; onChange: (s: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Countdown" className="inline-flex rounded-full border-2 border-ink p-1">
      {TIMER_OPTIONS.map((s) => (
        <button
          key={s}
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={`min-w-14 rounded-full px-3 py-1.5 text-sm font-semibold transition ${value === s ? 'bg-ink text-paper' : 'text-ink/70 hover:text-ink'}`}
        >
          {s}s
        </button>
      ))}
    </div>
  );
}

type ThumbProps = {
  template: TemplateId;
  layout: LayoutId;
  filter: FilterId;
  photosA?: (string | undefined)[];
  photosB?: (string | undefined)[];
  nameA: string;
  nameB: string;
  width: number;
};

/** Live miniature of a template, drawn with the real strip renderer. */
export function TemplateThumb({ template, layout, filter, photosA = [], photosB = [], nameA, nameB, width }: ThumbProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const keyA = photosA.join('|');
  const keyB = photosB.join('|');

  useEffect(() => {
    let cancelled = false;
    const load = (list: (string | undefined)[]) =>
      Promise.all(Array.from({ length: getLayout(layout).count }, (_, i) => (list[i] ? loadImage(list[i]!).catch(() => null) : Promise.resolve(null))));
    (async () => {
      const [a, b] = await Promise.all([load(photosA), load(photosB), loadStripFonts()]);
      const canvas = ref.current;
      if (cancelled || !canvas) return;
      const { w, h } = stripSize(getTemplate(template), layout);
      const scale = (width * Math.min(2, window.devicePixelRatio || 1)) / w;
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.scale(scale, scale);
      drawStrip(ctx, { photosA: a, photosB: b, nameA, nameB, date: new Date(), filter, template, layout }, Math.max(scale, 0.12));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, layout, filter, keyA, keyB, nameA, nameB, width]);

  const { w, h } = stripSize(getTemplate(template), layout);
  return <canvas ref={ref} style={{ width, height: (width * h) / w }} className="block" aria-hidden="true" />;
}

export function TemplatePicker({
  value,
  onChange,
  ...thumb
}: Omit<ThumbProps, 'template' | 'width'> & { value: TemplateId; onChange: (t: TemplateId) => void }) {
  return (
    <div role="radiogroup" aria-label="Strip template" className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2 pt-1 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:overflow-visible">
      {TEMPLATES.map((t) => {
        const active = t.id === value;
        return (
          <button key={t.id} role="radio" aria-checked={active} onClick={() => onChange(t.id)} className="group flex shrink-0 flex-col items-center gap-1.5">
            <span className={`block rounded-[3px] shadow-sm ring-offset-2 ring-offset-paper transition group-hover:-translate-y-0.5 group-active:scale-95 ${active ? 'ring-2 ring-ink' : 'ring-1 ring-ink/10'}`}>
              <TemplateThumb template={t.id} width={thumb.layout === 'strip' ? 56 : 80} {...thumb} />
            </span>
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${active ? 'text-ink' : 'text-ink/55'}`}>{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Tiny diagram of each layout. Locked once the first photo is taken (the photo count depends on it). */
export function LayoutPicker({ value, onChange, disabled }: { value: LayoutId; onChange: (l: LayoutId) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Layout" className="flex flex-wrap gap-3">
      {LAYOUTS.map((l) => {
        const active = l.id === value;
        const rows = Math.ceil(l.count / l.cols);
        return (
          <button
            key={l.id}
            role="radio"
            aria-checked={active}
            disabled={disabled && !active}
            onClick={() => onChange(l.id)}
            className="group flex flex-col items-center gap-1.5 disabled:opacity-30"
          >
            <span className={`grid h-14 w-14 place-items-center rounded-xl bg-white transition group-active:scale-90 ${active ? 'ring-2 ring-ink' : 'ring-1 ring-ink/15 group-hover:ring-ink/40'}`}>
              <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${l.cols}, 1fr)`, width: l.cols === 1 ? 18 : 36 }}>
                {Array.from({ length: l.count }, (_, i) => (
                  <span key={i} className="grid grid-cols-2 gap-px" style={{ height: rows === 1 ? 14 : rows === 2 ? 11 : rows === 3 ? 8 : 8 }}>
                    <span className="bg-ink" />
                    <span className="bg-ink/40" />
                  </span>
                ))}
              </span>
            </span>
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${active ? 'text-ink' : 'text-ink/55'}`}>{l.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Props grouped by category; wear one from each. Tap again to take it off. */
export function StickerPicker({ value, onChange }: { value: StickerSet; onChange: (s: StickerSet) => void }) {
  const any = Object.values(value).some(Boolean);
  return (
    <div className="space-y-4">
      {STICKER_CATEGORIES.map((cat) => (
        <div key={cat.id}>
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink/45">{cat.name}</p>
          <div role="group" aria-label={cat.name} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-0.5 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible">
            {STICKERS.filter((s) => s.category === cat.id).map((s) => {
              const active = value[cat.id] === s.id;
              return (
                <button
                  key={s.id}
                  aria-pressed={active}
                  title={s.name}
                  onClick={() => onChange({ ...value, [cat.id]: active ? undefined : s.id })}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-[22px] transition active:scale-90 ${active ? 'bg-ink shadow-md ring-2 ring-ink ring-offset-2 ring-offset-white' : 'bg-paper hover:bg-ink/10'}`}
                >
                  <span aria-hidden="true">{s.icon}</span>
                  <span className="sr-only">{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {any && (
        <button onClick={() => onChange({})} className="text-xs font-semibold uppercase tracking-wider text-ink/60 underline underline-offset-4 hover:text-ink">
          Remove all props
        </button>
      )}
    </div>
  );
}
