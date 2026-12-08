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
          <p className="flex items-center gap-2 font-display text-2xl">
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
            <Link to={`/join/${id}`} className="font-display font-bold underline underline-offset-4">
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
            <span className="font-script text-[1.25em] leading-[0.8] text-pink">photobooth</span> <span className="inline-block animate-bounce [animation-duration:2.4s]">♡</span>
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
          <ul className="mt-6 flex flex-wrap gap-2 font-display text-xs font-bold">
            {([['Free', 'bg-mint'], ['No sign-up', 'bg-butter'], ['Works on phones', 'bg-sky']] as const).map(([t, bg]) => (
              <li key={t} className={`flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 ${bg}`}>
                ✓ {t}
              </li>
            ))}
          </ul>
        </div>
        <HeroStrip />
      </div>

      {/* Ticker band */}
      <div className="relative left-1/2 my-8 w-screen sm:my-10 -translate-x-1/2 overflow-hidden -rotate-1 border-y-2 border-ink bg-pink py-3 text-ink">
        <div className="flex w-max animate-marquee gap-8 font-display text-xl sm:text-2xl">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-8">
              {t} <Star className="h-4 w-4" />
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <div className="grid grid-cols-2 gap-3 py-4 sm:gap-5 lg:grid-cols-4">
        <Feature n={FILTERS.length} icon="🎨" tone="bg-butter" title="Looks" text="B&W, sepia, vivid & more." />
        <Feature n={TEMPLATES.length} icon="🎀" tone="bg-rose" title="Templates" text="Classic, film, starry…" />
        <Feature n={LAYOUTS.length} icon="🖼️" tone="bg-sky" title="Layouts" text="Strip, single, 2×2, 3×3." />
        <Feature n={STICKERS.length} icon="🐶" tone="bg-mint" title="Props" text="Hats, ears, shades…" />
      </div>

      <Faq />

      {/* Closing CTA */}
      <div className="card mt-14 bg-butter! px-6 py-10 text-center sm:px-12 sm:py-12">
        <p className="text-4xl">💌</p>
        <p className="mt-3 font-display text-3xl leading-tight sm:text-5xl">Miss them? Take a photo together.</p>
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setTimeout(() => document.getElementById('name')?.focus(), 400);
          }}
          className="mt-7 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-pink px-7 py-3 font-display text-base font-bold text-ink pop-shadow transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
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
      <h2 className="font-display text-4xl sm:text-5xl">Questions? <span className="font-script text-pink">answers!</span></h2>
      <div className="card mt-6 divide-y-2 divide-dashed divide-ink/15 px-5 sm:px-6">
        {FAQS.map(([q, a]) => (
          <details key={q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-bold sm:text-lg [&::-webkit-details-marker]:hidden">
              {q}
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-rose text-sm font-bold transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 pr-10 leading-relaxed text-ink/70">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Feature({ n, icon, tone, title, text }: { n: number; icon: string; tone: string; title: string; text: string }) {
  return (
    <div className="card p-4 transition hover:-translate-y-1 sm:p-5">
      <span className={`grid h-11 w-11 place-items-center rounded-xl border-2 border-ink text-xl ${tone}`} aria-hidden="true">{icon}</span>
      <p className="mt-3 font-display text-3xl sm:text-4xl">
        {n} <span className="text-lg sm:text-xl">{title}</span>
      </p>
      <p className="mt-1 text-sm font-semibold text-ink/60">{text}</p>
    </div>
  );
}

/** Decorative sample strip; cycles through the looks on hover. */
function HeroStrip() {
  const [i, setI] = useState(() => Math.max(0, FILTERS.findIndex((x) => x.id === 'normal')));
  const f = FILTERS[i % FILTERS.length];
  return (
    <button
      type="button"
      onClick={() => setI((n) => n + 1)}
      onMouseEnter={() => setI((n) => n + 1)}
      className="group relative mx-auto hidden w-52 md:block"
      aria-label="Preview the looks"
    >
      <Star className="absolute -left-10 -top-8 h-12 w-12 text-pink transition-transform duration-700 group-hover:rotate-90" />
      <span className="absolute -right-8 top-1/3 text-3xl transition-transform duration-500 group-hover:scale-125" aria-hidden="true">💗</span>
      <span className="absolute -bottom-2 -left-8 text-2xl" aria-hidden="true">✨</span>
      <div className="rotate-3 rounded-sm border-2 border-ink bg-white p-2.5 shadow-[6px_6px_0_var(--color-ink)] transition-transform duration-500 group-hover:rotate-1">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="mb-2 grid aspect-[3/2] grid-cols-2 last:mb-0" style={{ filter: filterCss(f.id) }}>
            <div className="flex items-end bg-[linear-gradient(135deg,#ffd3e1,#ff8fb4)] p-1.5 font-display text-[10px] text-white">You</div>
            <div className="flex items-end bg-[linear-gradient(135deg,#c6e4ff,#8fb8ff)] p-1.5 font-display text-[10px] text-white">Them</div>
          </div>
        ))}
        <p className="pt-2 text-center font-display text-sm">You ♡ Them</p>
      </div>
      <p className="mt-4 text-center font-display text-xs text-ink/60">Look: {f.name}</p>
    </button>
  );
}
