import { useState } from 'react';
import { Link } from 'react-router';
import { Booth } from '../components/Booth';
import { MiniStrip } from '../components/MiniStrip';
import { NameForm } from '../components/NameForm';
import { ShareLink } from '../components/ShareLink';
import { Star } from '../components/Star';
import { StepBar } from '../components/StepBar';
import { Button, Eyebrow, Heading, Notice, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { FILTERS, filterCss, isFilterId, type FilterId } from '../lib/filters';
import { LAYOUTS, isLayoutId, type LayoutId } from '../lib/layouts';
import { usePref } from '../lib/prefs';
import { STICKERS } from '../lib/stickers';
import { TEMPLATES, isTemplateId, type TemplateId } from '../lib/templates';
import { local, shareUrl } from '../lib/util';

type Stage = 'intro' | 'shooting' | 'uploading' | 'ready';

const STEPS = ['Shoot your half', 'Send the link', 'Print together'];
const TICKER = ['Strike a pose', 'Two places', 'One strip', 'Say cheese', 'Long distance', 'Best friends', 'Four frames'];

export function HomePage() {
  const [stage, setStage] = useState<Stage>('intro');
  const [name, setName] = useState('');
  const [savedFilter, setFilter] = usePref<FilterId>('pb:filter', 'bw');
  const [savedTemplate, setTemplate] = usePref<TemplateId>('pb:template', 'classic');
  const filter = isFilterId(savedFilter) ? savedFilter : 'bw';
  const template = isTemplateId(savedTemplate) ? savedTemplate : 'classic';
  const [savedLayout, setLayout] = usePref<LayoutId>('pb:layout', 'strip');
  const layout = isLayoutId(savedLayout) ? savedLayout : 'strip';
  const [photos, setPhotos] = useState<Blob[] | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);

  const upload = async (blobs: Blob[]) => {
    setPhotos(blobs);
    setPreviews((old) => {
      old.forEach((u) => URL.revokeObjectURL(u));
      return blobs.map((b) => URL.createObjectURL(b));
    });
    setStage('uploading');
    setError(null);
    try {
      const res = await api.createSession(name, blobs, { filter, template, layout });
      local.markOwner(res.id);
      setId(res.id);
      setStage('ready');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (stage === 'shooting') {
    return (
      <>
        <StepBar steps={STEPS} current={0} />
        <Booth side="left" myName={name} filter={filter} onFilterChange={setFilter} template={template} onTemplateChange={setTemplate} layout={layout} onLayoutChange={setLayout} onDone={upload} />
      </>
    );
  }

  if (stage === 'uploading') {
    return (
      <div className="mx-auto flex max-w-md animate-fade-up flex-col items-center gap-6 py-10 text-center">
        <MiniStrip left={previews} filter={filter} layout={layout} className={layout === 'strip' || layout === 'single' ? 'w-40' : 'w-64'} />
        {!error ? (
          <p className="flex items-center gap-2 font-display text-2xl uppercase">
            <Spinner /> Developing your photos…
          </p>
        ) : (
          <>
            <Notice title="Upload failed">{error}</Notice>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStage('shooting')}>
                Reshoot
              </Button>
              <Button onClick={() => photos && upload(photos)}>Try again</Button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (stage === 'ready' && id) {
    return (
      <div className="mx-auto max-w-4xl">
      <StepBar steps={STEPS} current={1} />
      <div className="grid animate-fade-up items-center gap-10 py-2 md:grid-cols-[1fr_auto]">
        <div>
          <Eyebrow>Almost there</Eyebrow>
          <Heading>Your half is ready</Heading>
          <p className="mt-5 max-w-md text-lg text-ink/75">
            Send this link to your friend. They’ll see your poses one by one and fill in the right side. Open the same link anytime to see the finished strip.
          </p>
          <div className="mt-8 max-w-lg">
            <ShareLink url={shareUrl(id)} text={`${name} started a photo strip with you!`} />
          </div>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            <Link to={`/join/${id}`} className="font-semibold uppercase tracking-wider underline underline-offset-4">
              Wait for my friend here
            </Link>
          </div>
        </div>
        <MiniStrip left={previews} filter={filter} layout={layout} className={`mx-auto rotate-2 ${layout === 'strip' || layout === 'single' ? 'w-44' : 'w-72'}`} />
      </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <div className="grid items-center gap-12 py-4 md:grid-cols-[1.3fr_1fr] md:py-10">
        <div>
          <Eyebrow>Two places · one strip</Eyebrow>
          <Heading>
            Long-distance
            <br />
            photobooth
          </Heading>
          <p className="mt-6 max-w-md text-lg text-ink/75">
            Take four photos on your side of the frame. Send the link. Your friend poses next to you from wherever they are. We print the strip.
          </p>
          <div className="mt-8">
            <NameForm
              cta="Start the booth"
              onSubmit={(n) => {
                setName(n);
                setStage('shooting');
              }}
            />
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold uppercase tracking-wider text-ink/55">
            {['Free', 'No sign-up', 'Works on phones', 'Nothing to install'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <span className="grid h-4 w-4 place-items-center rounded-full bg-ink text-[9px] text-paper">✓</span>
                {t}
              </li>
            ))}
          </ul>
          <ol className="mt-12 grid max-w-lg grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-4">
            {['Take 4 photos', 'Send the link', 'Friend fills the right side', 'Print & download'].map((s, i) => (
              <li key={s}>
                <span className="font-display text-2xl">0{i + 1}</span>
                <p className="mt-1 leading-snug text-ink/70">{s}</p>
              </li>
            ))}
          </ol>
        </div>
        <HeroStrip />
      </div>

      {/* Ticker band */}
      <div className="relative left-1/2 my-10 w-screen -translate-x-1/2 overflow-hidden border-y-2 border-ink bg-ink py-3 text-paper">
        <div className="flex w-max animate-marquee gap-8 font-display text-2xl uppercase">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-8">
              {t} <Star className="h-4 w-4" />
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <div className="grid gap-8 py-6 sm:grid-cols-2 lg:grid-cols-4">
        <Feature n={FILTERS.length} title="Looks" text="Classic B&W, Noir, Sepia, Vintage, Vivid, Faded, or just Normal. Switch anytime, even after shooting." />
        <Feature n={TEMPLATES.length} title="Templates" text="Clean white, noir, 35mm film, cream, starry night, blush. Restyle the finished strip before you download." />
        <Feature n={LAYOUTS.length} title="Layouts" text="Classic 4-frame strip, a single big frame, a 2×2 grid or a 3×3 grid. Countdown of 3, 5 or 10 seconds." />
        <Feature n={STICKERS.length} title="Props" text="Top hats, shades, crowns, bunny ears and more that follow your face, plus real booth sounds." />
      </div>

      <Faq />

      {/* Closing CTA */}
      <div className="mt-16 rounded-3xl bg-ink px-6 py-12 text-center text-paper sm:px-12">
        <Star className="mx-auto h-8 w-8" />
        <p className="mt-4 font-display text-4xl uppercase leading-none sm:text-6xl">Miss them? Take a photo together.</p>
        <p className="mx-auto mt-4 max-w-md text-paper/70">It takes about a minute. No account, no app, just a link.</p>
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setTimeout(() => document.getElementById('name')?.focus(), 400);
          }}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-paper px-7 py-3.5 text-sm font-semibold uppercase tracking-wider text-ink transition hover:bg-white active:scale-95"
        >
          <Star className="h-4 w-4" /> Start the booth
        </button>
      </div>
    </div>
  );
}

const FAQS: [string, string][] = [
  ['Is it really free?', 'Yes. No account, no watermark, no app. Just enter your name and go.'],
  ['How does my friend join?', 'After your photos, you get a link. Send it any way you like. They open it, see your poses one by one, and take theirs next to you.'],
  ['Does it work on phones?', 'Yes, on iPhone (Safari) and Android (Chrome). If the link opens inside Instagram, Messenger or TikTok, tap “Open in browser”, because those in-app browsers often block the camera.'],
  ['Who can see our photos?', 'Anyone who has the strip’s link. Links are random and hard to guess, but don’t share them publicly if you want the photos private.'],
  ['Can I download the photos separately?', 'Yes. On the finished strip, open the Photos tab to save each frame on its own, or all of them as a .zip.'],
];

function Faq() {
  return (
    <section className="mx-auto mt-16 max-w-3xl">
      <h2 className="font-display text-4xl uppercase sm:text-5xl">Questions</h2>
      <div className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
        {FAQS.map(([q, a]) => (
          <details key={q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink text-sm transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 pr-10 leading-relaxed text-ink/70">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Feature({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="border-t-2 border-ink pt-4">
      <p className="font-display text-5xl uppercase">
        {n} <span className="text-2xl">{title}</span>
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink/70">{text}</p>
    </div>
  );
}

/** Decorative sample strip; cycles through the looks on hover. */
function HeroStrip() {
  const [i, setI] = useState(0);
  const f = FILTERS[i % FILTERS.length];
  return (
    <button
      type="button"
      onClick={() => setI((n) => n + 1)}
      onMouseEnter={() => setI((n) => n + 1)}
      className="group relative mx-auto hidden w-52 md:block"
      aria-label="Preview the looks"
    >
      <Star className="absolute -left-10 -top-8 h-12 w-12 transition-transform duration-700 group-hover:rotate-90" />
      <div className="rotate-3 bg-white p-2.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)] transition-transform duration-500 group-hover:rotate-1">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="mb-2 grid aspect-[3/2] grid-cols-2 last:mb-0" style={{ filter: filterCss(f.id) }}>
            <div className="flex items-end bg-[linear-gradient(135deg,#f7c59f,#ef6f6c)] p-1.5 text-[9px] font-semibold uppercase tracking-widest text-white">You</div>
            <div className="flex items-end bg-[linear-gradient(135deg,#6aa9e9,#3d348b)] p-1.5 text-[9px] font-semibold uppercase tracking-widest text-white">Them</div>
          </div>
        ))}
        <p className="pt-2 text-center font-display text-sm uppercase">You ✦ Them</p>
      </div>
      <p className="mt-4 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/50">Look: {f.name}</p>
    </button>
  );
}
