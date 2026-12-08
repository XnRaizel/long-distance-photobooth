import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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

  const live = (
    <div className="relative h-full w-full overflow-hidden bg-neutral-900">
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
          <span className="animate-pop font-display text-[6.5rem] leading-none text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.6)] sm:text-[9rem]">{count}</span>
        </div>
      )}
      {phase === 'getready' && (
        <div className="absolute inset-x-0 bottom-3 text-center">
          <span className="rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-white">Next pose…</span>
        </div>
      )}
      <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-300 ${flash ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  );

  const partner = partnerPhotos?.[index];
  const other = partner ? (
    <img src={partner} alt={`${partnerName ?? 'Friend'}'s pose ${index + 1}`} className="h-full w-full object-cover" style={{ filter: css }} />
  ) : (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[repeating-linear-gradient(45deg,#f1eee7_0_10px,#e9e5dc_10px_20px)] text-center text-ink/40">
      <Star className="h-5 w-5" />
      <span className="px-3 text-[10px] font-semibold uppercase tracking-widest">Your friend’s half</span>
    </div>
  );

  const mine = shots.map((s) => s.url);
  const stripLeft = side === 'left' ? mine : partnerPhotos;
  const stripRight = side === 'right' ? mine : partnerPhotos;
  const counting = phase === 'countdown' || phase === 'getready';

  return (
    <div className="mx-auto grid max-w-6xl animate-fade-up gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      <section>
        {/* Header: frame counter + progress */}
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <p className="font-display text-3xl uppercase leading-none sm:text-4xl">
              Frame {index + 1} <span className="text-ink/30">/ {TOTAL}</span>
            </p>
            {partner && <p className="mt-1.5 text-xs font-semibold uppercase tracking-widest text-ink/60">Match {partnerName}’s pose →</p>}
          </div>
          <div className="flex gap-1.5" aria-label={`${shots.length} of ${TOTAL} photos taken`}>
            {Array.from({ length: TOTAL }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-colors ${TOTAL > 4 ? 'w-3 sm:w-5' : 'w-7 sm:w-10'} ${i < shots.length ? 'bg-ink' : i === shots.length ? 'bg-ink/40' : 'bg-ink/15'}`} />
            ))}
          </div>
        </div>

        {/* The frame: full-bleed on phones */}
        <div className="-mx-5 bg-white p-2 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.45)] sm:mx-0 sm:rounded-2xl sm:p-3">
          <div className="grid aspect-[3/2] grid-cols-2 overflow-hidden sm:rounded-xl">
            {side === 'left' ? live : other}
            {side === 'right' ? live : other}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-5 grid min-h-24 grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="justify-self-start">
            {phase === 'review' && (
              <Button variant="secondary" onClick={retake}>
                Retake
              </Button>
            )}
          </div>

          <div className="flex flex-col items-center gap-1.5">
            {phase === 'review' ? (
              <button
                onClick={accept}
                className="grid h-20 w-20 place-items-center rounded-full bg-ink text-paper shadow-lg transition hover:scale-105 active:scale-95"
                aria-label={index + 1 === TOTAL ? 'Finish' : 'Continue'}
              >
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12 5 5L20 7" />
                </svg>
              </button>
            ) : (
              <button
                onClick={counting ? cancelCountdown : beginCountdown}
                disabled={!ready}
                aria-label={counting ? 'Cancel countdown' : 'Take photo'}
                className="group grid h-20 w-20 place-items-center rounded-full border-4 border-ink bg-paper transition active:scale-95 disabled:opacity-40"
              >
                <span className={`block bg-ink transition-all duration-200 ${counting ? 'h-7 w-7 rounded-md' : 'h-14 w-14 rounded-full group-hover:h-12 group-hover:w-12'}`} />
              </button>
            )}
            <span className="text-[11px] font-semibold uppercase tracking-widest text-ink/60">
              {phase === 'review' ? (index + 1 === TOTAL ? 'Finish' : 'Continue') : counting ? (phase === 'getready' ? 'Get ready' : 'Tap to cancel') : 'Shoot'}
            </span>
          </div>

          <div className="justify-self-end text-right">
            {captureError && <p className="text-sm text-red-700">{captureError}</p>}
            {phase === 'idle' && !captureError && <p className="hidden text-[11px] uppercase tracking-widest text-ink/40 sm:block">Space to shoot</p>}
          </div>
        </div>
      </section>

      {/* Control deck */}
      <aside className="space-y-6 lg:pt-12">
        <div className="rounded-3xl bg-white p-4 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)] ring-1 ring-ink/5 sm:p-5">
          <Tabs<Deck>
            label="Booth settings"
            value={deck}
            onChange={setDeck}
            tabs={[
              { id: 'props', label: worn.length ? `Props · ${worn.length}` : 'Props' },
              { id: 'look', label: 'Look' },
              ...(onLayoutChange ? [{ id: 'layout' as Deck, label: 'Layout' }] : []),
              ...(template && onTemplateChange ? [{ id: 'template' as Deck, label: 'Style' }] : []),
              { id: 'timer', label: `${timer}s` },
            ]}
          />
          <div className="mt-5 min-h-28">
            {deck === 'props' && (
              <Panel hint="Mix one from each row. Props follow your face.">
                <StickerPicker value={props} onChange={setProps} />
              </Panel>
            )}
            {deck === 'look' && (
              <Panel hint={onFilterChange ? 'Changes the whole strip, anytime.' : `Chosen by ${partnerName}.`}>
                {onFilterChange ? <FilterPicker value={filter} onChange={onFilterChange} /> : <FilterBadge filter={filter} />}
              </Panel>
            )}
            {deck === 'layout' && onLayoutChange && (
              <Panel hint={shots.length ? 'Locked after the first photo.' : `${TOTAL} photo${TOTAL > 1 ? 's' : ''} each. Your friend gets the same layout.`}>
                <LayoutPicker value={layout} onChange={onLayoutChange} disabled={shots.length > 0 || phase !== 'idle'} />
              </Panel>
            )}
            {deck === 'template' && template && onTemplateChange && (
              <Panel hint="The design of the printed strip.">
                <TemplatePicker value={template} onChange={onTemplateChange} layout={layout} filter={filter} photosA={stripLeft} photosB={stripRight} nameA={side === 'left' ? myName : partnerName ?? 'Friend'} nameB={side === 'right' ? myName : 'Friend'} />
              </Panel>
            )}
            {deck === 'timer' && (
              <Panel hint="Seconds before each photo.">
                <TimerPicker value={timer} onChange={setTimer} />
              </Panel>
            )}
          </div>
        </div>
        <div className="hidden lg:block">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/60">Your strip so far</p>
          <MiniStrip left={stripLeft} right={stripRight} filter={filter} layout={layout} active={shots.length < TOTAL ? shots.length : undefined} className={getLayout(layout).cols > 1 ? 'w-64' : 'w-40'} />
        </div>
      </aside>
    </div>
  );
}

type Deck = 'props' | 'look' | 'layout' | 'template' | 'timer';

function Panel({ hint, children }: { hint?: string; children: ReactNode }) {
  return (
    <div className="animate-fade-up">
      {hint && <p className="mb-4 text-xs text-ink/55">{hint}</p>}
      {children}
    </div>
  );
}

function FilterBadge({ filter }: { filter: FilterId }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold uppercase tracking-wider">
      <span className="h-4 w-4 rounded-full" style={{ background: 'linear-gradient(135deg,#f7c59f,#ef6f6c 35%,#6aa9e9 70%,#3d348b)', filter: filterCss(filter) }} />
      {FILTERS.find((f) => f.id === filter)?.name ?? filter}
    </span>
  );
}
