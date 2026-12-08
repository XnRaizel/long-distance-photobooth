import { useCallback, useEffect, useRef, useState } from 'react';
import { useCamera } from '../hooks/useCamera';
import { FILTERS, filterCss, type FilterId } from '../lib/filters';
import { captureHalf } from '../lib/image';
import { getLayout, type LayoutId } from '../lib/layouts';
import { usePref } from '../lib/prefs';
import { sound } from '../lib/sound';
import { stickerList, type StickerSet } from '../lib/stickers';
import type { TemplateId } from '../lib/templates';
import { FilterPicker, LayoutPicker, StickerPicker, TemplatePicker, TimerPicker } from './Pickers';
import { StickerOverlay } from './StickerOverlay';
import { Tabs } from './Tabs';
import { MiniStrip } from './MiniStrip';
import { Sheet } from './Sheet';
import { Star } from './Star';
import { Button, Notice, Spinner } from './ui';

type Shot = { blob: Blob; url: string };
type Phase = 'idle' | 'getready' | 'countdown' | 'review';

type Props = {
  /** Which half of each frame this person fills. */
  side: 'left' | 'right';
  myName: string;
  /** The other person's photos (shown in the opposite half), for Person B. */
  partnerPhotos?: string[];
  partnerName?: string;
  filter: FilterId;
  /** Only Person A chooses the look and template; Person B sees A's choice. */
  onFilterChange?: (f: FilterId) => void;
  template?: TemplateId;
  onTemplateChange?: (t: TemplateId) => void;
  layout: LayoutId;
  onLayoutChange?: (l: LayoutId) => void;
  onDone: (photos: Blob[]) => void;
};

export function Booth({ side, myName, partnerPhotos, partnerName, filter, onFilterChange, template, onTemplateChange, layout, onLayoutChange, onDone }: Props) {
  const TOTAL = getLayout(layout).count;
  const { videoRef, status, problem, start, stop } = useCamera();
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [props, setProps] = useState<StickerSet>({});
  const worn = stickerList(props);
  const [deck, setDeck] = useState<Deck>('props');
  const [sheet, setSheet] = useState(false);
  const [timer, setTimer] = usePref<number>('pb:timer', 3);
  const [shots, setShots] = useState<Shot[]>([]);
  const [pending, setPending] = useState<Shot | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [count, setCount] = useState(timer);
  const [flash, setFlash] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const urlsRef = useRef<string[]>([]);

  const index = Math.min(shots.length, TOTAL - 1); // current frame (0-based)
  const css = filterCss(filter);
  const ready = status === 'ready';

  useEffect(() => {
    void start();
  }, [start]);

  // Revoke object URLs on unmount.
  useEffect(() => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const beginCountdown = useCallback(() => {
    setCaptureError(null);
    setCount(timer);
    setPhase('countdown');
  }, [timer]);

  const cancelCountdown = () => setPhase('idle');

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      const blob = await captureHalf(video, worn.length ? overlayRef.current : null);
      const url = URL.createObjectURL(blob);
      urlsRef.current.push(url);
      sound.shutter();
      setPending({ blob, url });
      setFlash(true);
      setTimeout(() => setFlash(false), 380);
      setPhase('review');
    } catch (e) {
      setCaptureError((e as Error).message);
      setPhase('idle');
    }
  }, [videoRef, worn.length]);

  // Countdown ticker: N → … → 1 → snap.
  useEffect(() => {
    if (phase === 'getready') {
      const t = setTimeout(beginCountdown, 1400);
      return () => clearTimeout(t);
    }
    if (phase !== 'countdown') return;
    if (count === 0) {
      void capture();
      return;
    }
    sound.tick(count === 1);
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, count, capture, beginCountdown]);

  const retake = useCallback(() => {
    setPending(null);
    beginCountdown();
  }, [beginCountdown]);

  const accept = useCallback(() => {
    if (!pending) return;
    const next = [...shots, pending];
    setShots(next);
    setPending(null);
    if (next.length === TOTAL) {
      stop();
      onDone(next.map((s) => s.blob));
    } else {
      setPhase('getready'); // auto-start the next countdown after a short breath
    }
  }, [pending, shots, stop, onDone, TOTAL]);

  // Keyboard: Space = shoot / continue, R = retake, Esc = cancel countdown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (phase === 'idle' && ready) beginCountdown();
        else if (phase === 'review') accept();
      } else if (e.key.toLowerCase() === 'r' && phase === 'review') retake();
      else if (e.key === 'Escape' && phase === 'countdown') cancelCountdown();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, ready, beginCountdown, accept, retake]);

  if (status === 'error' && problem) {
    return (
      <div className="mx-auto max-w-lg animate-fade-up">
        <Notice title={problem.title}>
          <p>{problem.message}</p>
          {problem.canRetry && (
            <Button className="mt-4" onClick={() => void start()}>
              Try again
            </Button>
          )}
        </Notice>
      </div>
    );
  }

  const partner = partnerPhotos?.[index];
  const mine = shots.map((s) => s.url);
  const stripLeft = side === 'left' ? mine : partnerPhotos;
  const stripRight = side === 'right' ? mine : partnerPhotos;
  const counting = phase === 'countdown' || phase === 'getready';
  const last = index + 1 === TOTAL;

  /* ---------- the viewfinder ---------- */

  const live = (
    <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-900 lg:aspect-auto lg:h-full">
      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" style={{ filter: css }} />
      {ready && <StickerOverlay videoRef={videoRef} canvasRef={overlayRef} stickers={worn} css={css} />}
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-paper">
          <Spinner className="h-6 w-6" />
          <span className="text-xs uppercase tracking-widest">Starting camera…</span>
        </div>
      )}
      {pending && <img src={pending.url} alt={`Your photo ${index + 1}`} className="absolute inset-0 h-full w-full object-cover" style={{ filter: css }} />}
      {phase === 'countdown' && count > 0 && (
        <div key={count} className="absolute inset-0 flex items-center justify-center bg-black/10">
          <span className="animate-pop font-display text-[8rem] leading-none text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.6)] sm:text-[9rem]">{count}</span>
        </div>
      )}
      {phase === 'getready' && (
        <div className="absolute inset-x-0 bottom-4 text-center">
          <span className="rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-white">Next pose…</span>
        </div>
      )}
      <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-300 ${flash ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  );

  // Phone: friend's pose floats as a picture-in-picture. Desktop: it's the other half of the frame.
  const other = partner ? (
    <div
      className={`absolute top-3 z-10 w-[30%] overflow-hidden rounded-xl shadow-lg ring-2 ring-white lg:static lg:z-auto lg:h-full lg:w-full lg:rounded-none lg:shadow-none lg:ring-0 ${side === 'right' ? 'left-3' : 'right-3'}`}
    >
      <img src={partner} alt={`${partnerName ?? 'Friend'}'s pose ${index + 1}`} className="aspect-[3/4] h-full w-full object-cover lg:aspect-auto" style={{ filter: css }} />
      <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-semibold uppercase tracking-widest text-white lg:hidden">{partnerName}</span>
    </div>
  ) : (
    <div className="hidden h-full w-full flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(45deg,#f1eee7_0_10px,#e9e5dc_10px_20px)] text-center text-ink/40 lg:flex">
      <Star className="h-5 w-5" />
      <span className="px-3 text-[10px] font-semibold uppercase tracking-widest">Friend’s half</span>
    </div>
  );

  /* ---------- settings (sidebar on desktop, bottom sheet on phones) ---------- */

  const decks: { id: Deck; label: string }[] = [
    { id: 'props', label: worn.length ? `Props · ${worn.length}` : 'Props' },
    { id: 'look', label: 'Look' },
    ...(onLayoutChange ? [{ id: 'layout' as Deck, label: 'Layout' }] : []),
    ...(template && onTemplateChange ? [{ id: 'template' as Deck, label: 'Style' }] : []),
    { id: 'timer', label: `${timer}s` },
  ];

  const deckContent = (d: Deck) => (
    <div key={d} className="animate-fade-up">
      {d === 'props' && <StickerPicker value={props} onChange={setProps} />}
      {d === 'look' && (onFilterChange ? <FilterPicker value={filter} onChange={onFilterChange} /> : <FilterBadge filter={filter} />)}
      {d === 'layout' && onLayoutChange && (
        <>
          <LayoutPicker value={layout} onChange={onLayoutChange} disabled={shots.length > 0 || phase !== 'idle'} />
          {shots.length > 0 && <p className="mt-3 text-xs text-ink/50">Locked after the first photo.</p>}
        </>
      )}
      {d === 'template' && template && onTemplateChange && (
        <TemplatePicker value={template} onChange={onTemplateChange} layout={layout} filter={filter} photosA={stripLeft} photosB={stripRight} nameA={side === 'left' ? myName : partnerName ?? 'Friend'} nameB={side === 'right' ? myName : 'Friend'} />
      )}
      {d === 'timer' && <TimerPicker value={timer} onChange={setTimer} />}
    </div>
  );

  /* ---------- controls ---------- */

  const shutter =
    phase === 'review' ? (
      <button onClick={accept} aria-label={last ? 'Finish' : 'Continue'} className="grid h-[76px] w-[76px] place-items-center rounded-full bg-ink text-paper shadow-lg transition hover:scale-105 active:scale-95">
        <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m5 12 5 5L20 7" />
        </svg>
      </button>
    ) : (
      <button
        onClick={counting ? cancelCountdown : beginCountdown}
        disabled={!ready}
        aria-label={counting ? 'Cancel countdown' : 'Take photo'}
        className="group grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-ink bg-paper transition active:scale-95 disabled:opacity-40"
      >
        <span className={`block bg-ink transition-all duration-200 ${counting ? 'h-7 w-7 rounded-md' : 'h-14 w-14 rounded-full group-hover:h-12 group-hover:w-12'}`} />
      </button>
    );

  return (
    <div className="mx-auto grid max-w-6xl animate-fade-up grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <section className="min-w-0">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="font-display text-3xl uppercase leading-none sm:text-4xl">
            Frame {index + 1} <span className="text-ink/30">/ {TOTAL}</span>
          </p>
          <div className="flex gap-1" aria-label={`${shots.length} of ${TOTAL} photos taken`}>
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-colors ${TOTAL > 4 ? 'w-3 sm:w-5' : 'w-6 sm:w-10'} ${i < shots.length ? 'bg-ink' : i === shots.length ? 'bg-ink/40' : 'bg-ink/15'}`} />
            ))}
          </div>
        </div>

        {/* Viewfinder: big portrait on phones, side-by-side frame on desktop */}
        <div className="mx-auto w-[min(100%,calc(58dvh*0.75))] lg:w-full lg:rounded-2xl lg:bg-white lg:p-3 lg:shadow-[0_18px_50px_-20px_rgba(0,0,0,0.45)]">
          <div className="relative overflow-hidden rounded-3xl lg:grid lg:aspect-[3/2] lg:grid-cols-2 lg:rounded-xl">
            {side === 'left' ? live : other}
            {side === 'right' ? live : other}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="justify-self-start">
            {phase === 'review' && (
              <Button variant="secondary" className="px-4! sm:px-6!" onClick={retake}>
                Retake
              </Button>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            {shutter}
            <span className="text-[10px] font-semibold uppercase tracking-widest text-ink/55">
              {phase === 'review' ? (last ? 'Finish' : 'Continue') : phase === 'getready' ? 'Get ready' : counting ? 'Cancel' : 'Shoot'}
            </span>
          </div>
          <div className="justify-self-end text-right">{captureError && <p className="text-xs text-red-700">{captureError}</p>}</div>
        </div>

        {/* Phone: setting chips open a bottom sheet */}
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:hidden">
          {decks.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                setDeck(d.id);
                setSheet(true);
              }}
              className="shrink-0 rounded-full border-2 border-ink/15 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider transition active:scale-95"
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Phone: progress thumbnails */}
        {shots.length > 0 && (
          <div className="mt-4 flex gap-1.5 overflow-x-auto [scrollbar-width:none] lg:hidden">
            {Array.from({ length: TOTAL }, (_, i) => (
              <div key={i} className={`grid aspect-[3/2] w-16 shrink-0 grid-cols-2 overflow-hidden rounded-md bg-ink/10 ${i === shots.length ? 'ring-2 ring-ink' : ''}`}>
                {[stripLeft?.[i], stripRight?.[i]].map((src, k) =>
                  src ? <img key={k} src={src} alt="" className="h-full w-full object-cover" style={{ filter: css }} /> : <span key={k} />,
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Desktop: settings sidebar */}
      <aside className="hidden min-w-0 space-y-6 lg:block lg:pt-12">
        <div className="rounded-3xl bg-white p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)] ring-1 ring-ink/5">
          <Tabs<Deck> label="Booth settings" value={deck} onChange={setDeck} tabs={decks} />
          <div className="mt-5 min-h-28">{deckContent(deck)}</div>
        </div>
        <MiniStrip left={stripLeft} right={stripRight} filter={filter} layout={layout} active={shots.length < TOTAL ? shots.length : undefined} className={getLayout(layout).cols > 1 ? 'w-64' : 'w-40'} />
      </aside>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={decks.find((d) => d.id === deck)?.label.split(' ·')[0] ?? ''}>
        {deckContent(deck)}
      </Sheet>
    </div>
  );
}

type Deck = 'props' | 'look' | 'layout' | 'template' | 'timer';

function FilterBadge({ filter }: { filter: FilterId }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold uppercase tracking-wider">
      <span className="h-4 w-4 rounded-full" style={{ background: 'linear-gradient(135deg,#f7c59f,#ef6f6c 35%,#6aa9e9 70%,#3d348b)', filter: filterCss(filter) }} />
      {FILTERS.find((f) => f.id === filter)?.name ?? filter}
    </span>
  );
}
