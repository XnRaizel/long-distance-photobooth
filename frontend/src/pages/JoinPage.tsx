import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Booth } from '../components/Booth';
import { FinishedStrip, type LocalStrip } from '../components/FinishedStrip';
import { MiniStrip } from '../components/MiniStrip';
import { NameForm } from '../components/NameForm';
import { StepBar } from '../components/StepBar';
import { ShareLink } from '../components/ShareLink';
import { Button, Eyebrow, Heading, Notice, Spinner } from '../components/ui';
import { ApiError, api, type Session } from '../lib/api';
import { buildStrip } from '../lib/strip';
import { local, shareUrl } from '../lib/util';

export function JoinPage() {
  const { id = '' } = useParams();
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const load = useCallback(async () => {
    try {
      setSession(await api.getSession(id));
      setLoadError(null);
    } catch (e) {
      setLoadError(e as ApiError);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!session) {
    if (loadError) {
      return (
        <div className="mx-auto max-w-lg py-10">
          {loadError.status === 404 ? (
            <Notice title="Strip not found">
              Double-check the link. <Link to="/" className="underline">Start a new one?</Link>
            </Notice>
          ) : (
            <Notice title="Couldn’t load this strip">
              <p>{loadError.message}</p>
              <Button className="mt-4" onClick={() => void load()}>
                Try again
              </Button>
            </Notice>
          )}
        </div>
      );
    }
    return (
      <p className="flex items-center justify-center gap-2 py-20 font-display text-2xl uppercase">
        <Spinner /> Loading…
      </p>
    );
  }

  if (session.status === 'complete') return <FinishedStrip session={session} />;
  if (local.isOwner(session.id)) return <OwnerWaiting session={session} onUpdate={setSession} />;
  return <GuestFlow session={session} reload={load} />;
}

/** Person A came back to their own link before the friend finished. */
function OwnerWaiting({ session, onUpdate }: { session: Session; onUpdate: (s: Session) => void }) {
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const s = await api.getSession(session.id).catch(() => null);
      if (s && s.status === 'complete') onUpdate(s);
    }, 6000);
    return () => clearInterval(timer);
  }, [session.id, onUpdate]);

  return (
    <div className="mx-auto grid max-w-4xl animate-fade-up items-center gap-10 py-6 md:grid-cols-[1fr_auto]">
      <div>
        <Eyebrow>Waiting for your friend</Eyebrow>
        <Heading>Your half is ready</Heading>
        <p className="mt-5 max-w-md text-lg text-ink/75">
          Send this link to your friend. Keep this page open and the strip will print here as soon as they finish.
        </p>
        <div className="mt-8 max-w-lg">
          <ShareLink url={shareUrl(session.id)} text={`${session.nameA} started a photo strip with you!`} />
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs uppercase tracking-widest text-ink/50">
          <Spinner className="h-3 w-3" /> Checking for their photos…
        </p>
      </div>
      <MiniStrip left={session.photosA} filter={session.filter} layout={session.layout} className={`mx-auto rotate-2 ${session.layout === 'strip' || session.layout === 'single' ? 'w-44' : 'w-72'}`} />
    </div>
  );
}

/** Person B: intro → booth → upload → finished strip. */
function GuestFlow({ session, reload }: { session: Session; reload: () => Promise<void> }) {
  const [stage, setStage] = useState<'intro' | 'shooting' | 'uploading' | 'done'>('intro');
  const [name, setName] = useState('');
  const [photos, setPhotos] = useState<Blob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ session: Session; strip: LocalStrip | null } | null>(null);

  const submit = async (blobs: Blob[]) => {
    setPhotos(blobs);
    setStage('uploading');
    setError(null);
    let updated: Session;
    try {
      updated = await api.completeSession(session.id, name, blobs);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        await reload(); // someone already finished it: show the finished strip
        return;
      }
      setError((e as Error).message);
      return;
    }

    // Build the strip locally (our photos are still in memory), show it, and save it in the background.
    let strip: LocalStrip | null = null;
    const localUrls = blobs.map((b) => URL.createObjectURL(b));
    try {
      const blob = await buildStrip({
        photosA: updated.photosA,
        photosB: localUrls,
        nameA: updated.nameA,
        nameB: updated.nameB ?? name,
        date: new Date(updated.createdAt),
        filter: updated.filter,
        template: updated.template,
        layout: updated.layout,
      });
      strip = { url: URL.createObjectURL(blob), blob };
      api.uploadStrip(updated.id, blob).catch((err) => console.warn('Strip upload failed (will retry on next view):', err));
    } catch (err) {
      console.warn('Local strip build failed, falling back to remote photos:', err);
    } finally {
      localUrls.forEach((u) => URL.revokeObjectURL(u));
    }
    setResult({ session: updated, strip });
    setStage('done');
  };

  if (stage === 'done' && result) return <FinishedStrip session={result.session} initial={result.strip} />;

  if (stage === 'shooting') {
    return (
      <>
        <StepBar steps={['Say hi', 'Shoot your half', 'Print together']} current={1} />
        <Booth side="right" myName={name} partnerPhotos={session.photosA} partnerName={session.nameA} filter={session.filter} layout={session.layout} onDone={submit} />
      </>
    );
  }

  if (stage === 'uploading') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-16 text-center">
        {!error ? (
          <p className="flex items-center gap-2 font-display text-2xl uppercase">
            <Spinner /> Sending your photos…
          </p>
        ) : (
          <>
            <Notice title="Upload failed">{error}</Notice>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStage('shooting')}>
                Reshoot
              </Button>
              <Button onClick={() => photos && submit(photos)}>Try again</Button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="grid animate-fade-up items-center gap-12 py-4 md:grid-cols-[1.3fr_1fr] md:py-10">
      <div>
        <Eyebrow>You’re invited</Eyebrow>
        <Heading className="break-words">{session.nameA} saved you a spot</Heading>
        <p className="mt-6 max-w-md text-lg text-ink/75">
          {session.nameA} took {session.photosA.length === 1 ? 'a photo' : `${session.photosA.length} photos`} on the left side of each frame. You’ll see each pose one at a time. Take yours on the right side: match it, mirror it, or react to it. Pick a 3, 5 or 10 second timer, and try the props.
        </p>
        <div className="mt-8">
          <NameForm
            cta="Start"
            onSubmit={(n) => {
              setName(n);
              setStage('shooting');
            }}
          />
        </div>
      </div>
      <MiniStrip left={session.photosA} filter={session.filter} layout={session.layout} className={`mx-auto -rotate-2 ${session.layout === 'strip' || session.layout === 'single' ? 'w-48' : 'w-72'}`} />
    </div>
  );
}
