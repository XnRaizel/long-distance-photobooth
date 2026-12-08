import { useState } from 'react';
import type { Session } from '../lib/api';
import { filterCss, type FilterId } from '../lib/filters';
import { renderFrame, zipFrames } from '../lib/frames';
import { downloadBlob, slug } from '../lib/util';
import { useToast } from './Toast';
import { Button, Spinner } from './ui';

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" />
  </svg>
);

/** Every frame as its own photo, each downloadable, plus "download all" as a .zip. */
export function FramesGallery({ session, filter, strip }: { session: Session; filter: FilterId; strip?: () => Promise<Blob | null> }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | 'all' | null>(null);
  const css = filterCss(filter);
  const base = `photobooth-${slug(session.nameA)}-${slug(session.nameB ?? 'friend')}`;
  const frames = session.photosA.map((a, i) => ({ a, b: session.photosB[i] }));

  const one = async (i: number) => {
    setBusy(i);
    try {
      downloadBlob(await renderFrame(frames[i].a, frames[i].b, filter), `${base}-${i + 1}.jpg`);
      toast(`Photo ${i + 1} downloaded`);
    } catch {
      toast('Download failed. Try again?', 'error');
    } finally {
      setBusy(null);
    }
  };

  const all = async () => {
    setBusy('all');
    try {
      const files = await Promise.all(frames.map(async (f, i) => ({ name: `${base}-${i + 1}.jpg`, blob: await renderFrame(f.a, f.b, filter) })));
      const stripBlob = strip ? await strip() : null;
      if (stripBlob) files.push({ name: `${base}-strip.png`, blob: stripBlob });
      downloadBlob(await zipFrames(files), `${base}.zip`);
      toast(`${files.length} files downloaded`);
    } catch {
      toast('Download failed. Try again?', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {frames.map((f, i) => (
          <figure key={i} className="group relative overflow-hidden rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-ink/5">
            <div className="grid aspect-[3/2] grid-cols-2 overflow-hidden rounded-lg">
              <img src={f.a} alt="" loading="lazy" className="h-full w-full object-cover" style={{ filter: css }} />
              <img src={f.b} alt="" loading="lazy" className="h-full w-full object-cover" style={{ filter: css }} />
            </div>
            <figcaption className="flex items-center justify-between px-1.5 pb-0.5 pt-2">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-ink/50">Photo {i + 1}</span>
              <button
                onClick={() => one(i)}
                disabled={busy !== null}
                aria-label={`Download photo ${i + 1}`}
                className="grid h-8 w-8 place-items-center rounded-full bg-ink text-paper transition hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                {busy === i ? <Spinner className="h-3.5 w-3.5" /> : <DownloadIcon />}
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      {frames.length > 1 && (
        <Button variant="secondary" className="mt-5 w-full sm:w-auto" onClick={all} disabled={busy !== null}>
          {busy === 'all' ? <Spinner className="h-4 w-4" /> : <DownloadIcon />} Download all (.zip)
        </Button>
      )}
    </div>
  );
}
