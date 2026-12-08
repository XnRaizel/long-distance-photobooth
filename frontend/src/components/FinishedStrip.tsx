import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, type Session } from '../lib/api';
import type { FilterId } from '../lib/filters';
import { buildStrip, formatStripDate } from '../lib/strip';
import type { TemplateId } from '../lib/templates';
import { downloadBlob, local, shareUrl, stripFilename } from '../lib/util';
import { FramesGallery } from './FramesGallery';
import { FilterPicker, TemplatePicker } from './Pickers';
import { PrintedStrip } from './PrintedStrip';
import { ShareLink } from './ShareLink';
import { Star } from './Star';
import { Tabs } from './Tabs';
import { useToast } from './Toast';
import { Button, Heading, Notice, Spinner } from './ui';

export type LocalStrip = { url: string; blob: Blob };
type Displayed = { url: string; blob?: Blob };
type Panel = 'save' | 'photos' | 'restyle';

export function FinishedStrip({ session, initial }: { session: Session; initial?: LocalStrip | null }) {
  const toast = useToast();
  const nameB = session.nameB ?? 'Friend';
  const [original, setOriginal] = useState<Displayed | null>(initial ?? null);
  const [style, setStyle] = useState<{ filter: FilterId; template: TemplateId }>({ filter: session.filter, template: session.template });
  const [restyled, setRestyled] = useState<Displayed | null>(null);
  const [restyling, setRestyling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Play the printing animation the first time this device sees the finished strip.
  const [animate, setAnimate] = useState(() => !local.hasSeen(session.id));
  const [printed, setPrinted] = useState(!animate);
  const [replayKey, setReplayKey] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [panel, setPanel] = useState<Panel>('save');

  const isOriginal = style.filter === session.filter && style.template === session.template;
  const shown = isOriginal ? original : restyled;
  const stripOpts = { photosA: session.photosA, photosB: session.photosB, nameA: session.nameA, nameB, date: new Date(session.createdAt), layout: session.layout };

  // The shared strip: saved PNG, or rebuild it (and try saving again) if the upload never happened.
  useEffect(() => {
    if (original) return;
    if (session.finalStripUrl) {
      setOriginal({ url: session.finalStripUrl });
      return;
    }
    let cancelled = false;
    buildStrip({ ...stripOpts, filter: session.filter, template: session.template })
      .then((blob) => {
        if (cancelled) return;
        setOriginal({ url: URL.createObjectURL(blob), blob });
        api.uploadStrip(session.id, blob).catch(() => {});
      })
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, original]);

  // A restyled copy, built locally for download.
  useEffect(() => {
    if (isOriginal) return;
    let cancelled = false;
    setRestyling(true);
    buildStrip({ ...stripOpts, ...style })
      .then((blob) => {
        if (cancelled) return;
        setRestyled((old) => {
          if (old) URL.revokeObjectURL(old.url);
          return { url: URL.createObjectURL(blob), blob };
        });
      })
      .catch((e) => !cancelled && setError((e as Error).message))
      .finally(() => !cancelled && setRestyling(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style.filter, style.template, isOriginal]);

  const handlePrinted = () => {
    setPrinted(true);
    local.markSeen(session.id);
  };

  const stripBlob = async (): Promise<Blob | null> => {
    if (!shown) return null;
    if (shown.blob) return shown.blob;
    const r = await fetch(shown.url);
    return r.ok ? r.blob() : null;
  };

  const download = async () => {
    if (!shown) return;
    setDownloading(true);
    try {
      const blob = await stripBlob();
      if (!blob) throw new Error();
      downloadBlob(blob, stripFilename(session.nameA, nameB));
      toast('Strip downloaded');
    } catch {
      window.open(shown.url, '_blank', 'noopener'); // fallback: open the image, long-press / right-click to save
    } finally {
      setDownloading(false);
    }
  };

  const count = session.photosA.length;

  return (
    <div className="grid animate-fade-up items-start gap-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
      {/* The print */}
      <div className="order-2 lg:sticky lg:top-6 lg:order-1">
        {error ? (
          <Notice title="Couldn’t develop the strip">{error}</Notice>
        ) : shown ? (
          <div className={`relative transition-opacity ${restyling ? 'opacity-60' : ''}`}>
            <PrintedStrip key={replayKey} src={shown.url} alt={`Photo strip of ${session.nameA} and ${nameB}`} animate={animate} wide={session.layout !== 'strip'} onPrinted={handlePrinted} />
            {restyling && <Spinner className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2" />}
          </div>
        ) : (
          <p className="flex items-center gap-2 font-display text-2xl uppercase">
            <Spinner /> Developing…
          </p>
        )}
      </div>

      {/* Details + actions */}
      <div className="order-1 lg:order-2 lg:pt-6">
        <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-ink/60">
          <span className={`h-2 w-2 rounded-full ${printed ? 'bg-emerald-500' : 'animate-pulse bg-red-500'}`} />
          {printed ? 'Printed' : 'Printing…'} · {formatStripDate(new Date(session.createdAt))}
        </p>
        <Heading className="break-words">
          {session.nameA} <Star className="inline h-8 w-8 align-middle sm:h-12 sm:w-12" /> {nameB}
        </Heading>
        <p className="mt-4 text-lg text-ink/70">
          {count === 1 ? 'One frame' : `${count} frames`}, two places, one {session.layout === 'strip' ? 'strip' : 'print'}.
        </p>

        <div className={`mt-8 transition-opacity duration-500 ${printed ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
          <div className="rounded-3xl bg-white p-4 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35)] ring-1 ring-ink/5 sm:p-6">
            <Tabs<Panel>
              label="Finished strip options"
              value={panel}
              onChange={setPanel}
              tabs={[
                { id: 'save', label: 'Save & share' },
                { id: 'photos', label: count === 1 ? 'Photo' : `Photos (${count})` },
                { id: 'restyle', label: 'Restyle' },
              ]}
            />
            <div className="mt-6">
              {panel === 'save' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={download} disabled={!shown || downloading || restyling}>
                      {downloading ? 'Preparing…' : 'Download strip (PNG)'}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setAnimate(true);
                        setPrinted(false);
                        setReplayKey((k) => k + 1);
                      }}
                    >
                      Print again
                    </Button>
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/60">Link to this strip</p>
                    <ShareLink url={shareUrl(session.id)} />
                  </div>
                </div>
              )}
              {panel === 'photos' && (
                <>
                  <p className="mb-4 text-sm text-ink/60">Each frame as its own photo, with your look applied.</p>
                  <FramesGallery session={session} filter={style.filter} strip={stripBlob} />
                </>
              )}
              {panel === 'restyle' && (
                <div>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/60">Look</p>
                    {!isOriginal && (
                      <button className="text-xs font-semibold uppercase tracking-wider underline underline-offset-4" onClick={() => setStyle({ filter: session.filter, template: session.template })}>
                        Reset to original
                      </button>
                    )}
                  </div>
                  <FilterPicker value={style.filter} onChange={(filter) => setStyle((s) => ({ ...s, filter }))} />
                  <p className="mb-3 mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/60">Template</p>
                  <TemplatePicker
                    value={style.template}
                    onChange={(template) => setStyle((s) => ({ ...s, template }))}
                    layout={session.layout}
                    filter={style.filter}
                    photosA={session.photosA}
                    photosB={session.photosB}
                    nameA={session.nameA}
                    nameB={nameB}
                  />
                  <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-xs text-ink/60">Restyling changes your downloads only. The shared link keeps the original.</p>
                </div>
              )}
            </div>
          </div>
          <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider underline underline-offset-4">
            <Star className="h-3.5 w-3.5" /> Start a new strip
          </Link>
        </div>
      </div>
    </div>
  );
}
