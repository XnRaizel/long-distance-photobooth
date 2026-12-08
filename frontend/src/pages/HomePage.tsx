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
            Send this link to your friend. The strip prints when they’re done.
          </p>
          <div className="mt-8 max-w-lg">
            <ShareLink url={shareUrl(id)} text={`${name} started a photo strip with you!`} />
          </div>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            <Link to={`/join/${id}`} className="font-semibold uppercase tracking-wider underline underline-offset-4">
              Wait here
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
      <div className="grid items-center gap-12 py-2 md:grid-cols-[1.3fr_1fr] md:py-10">
        <div>
          <Eyebrow>Two places · one strip</Eyebrow>
          <Heading>
            Long-distance
            <br />
            photobooth
          </Heading>
          <p className="mt-5 max-w-md text-lg text-ink/75">
            Shoot your half. Send the link. Your friend adds theirs.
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
            {['Free', 'No sign-up', 'Works on phones'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <span className="grid h-4 w-4 place-items-center rounded-full bg-ink text-[9px] text-paper">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <HeroStrip />
      </div>

      {/* Ticker band */}
      <div className="relative left-1/2 my-8 w-screen sm:my-10 -translate-x-1/2 overflow-hidden border-y-2 border-ink bg-ink py-3 text-paper">
        <div className="flex w-max animate-marquee gap-8 font-display text-2xl uppercase">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-8">
              {t} <Star className="h-4 w-4" />
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-4 lg:grid-cols-4">
        <Feature n={FILTERS.length} title="Looks" text="B&W, sepia, vivid & more." />
        <Feature n={TEMPLATES.length} title="Templates" text="Classic, film, starry…" />
        <Feature n={LAYOUTS.length} title="Layouts" text="Strip, single, 2×2, 3×3." />
        <Feature n={STICKERS.length} title="Props" text="Hats, ears, shades…" />
      </div>

      <Faq />

      {/* Closing CTA */}
      <div className="mt-14 rounded-3xl bg-ink px-6 py-10 sm:py-12 text-center text-paper sm:px-12">
        <Star className="mx-auto h-8 w-8" />
        <p className="mt-4 font-display text-4xl uppercase leading-none sm:text-6xl">Miss them? Take a photo together.</p>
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
  ['Is it free?', 'Yes. No account, no watermark.'],
  ['Camera not working?', 'Open the link in Safari or Chrome, not inside Messenger or Instagram, and allow camera access.'],
  ['Who can see our photos?', 'Only people with the link.'],
  ['Can I save single photos?', 'Yes, in the Photos tab of the finished strip.'],
];

function Faq() {
  return (
    <section className="mx-auto mt-14 max-w-3xl">
      <h2 className="font-display text-4xl uppercase sm:text-5xl">FAQ</h2>
      <div className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
        {FAQS.map(([q, a]) => (
          <details key={q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold sm:text-lg [&::-webkit-details-marker]:hidden">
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
      <p className="font-display text-4xl uppercase sm:text-5xl">
        {n} <span className="text-xl sm:text-2xl">{title}</span>
      </p>
      <p className="mt-1 text-sm text-ink/60">{text}</p>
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
