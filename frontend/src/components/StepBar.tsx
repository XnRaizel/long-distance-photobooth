/** "1 Shoot — 2 Share — 3 Print" progress indicator. */
export function StepBar({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-6 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] sm:mb-8" aria-label="Progress">
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? 'now' : 'todo';
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === 'now' ? 'step' : undefined}>
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[11px] transition ${state === 'todo' ? 'border-2 border-ink/20 text-ink/40' : 'bg-ink text-paper'}`}
            >
              {state === 'done' ? '✓' : i + 1}
            </span>
            <span className={state === 'todo' ? 'text-ink/40' : 'text-ink'}>{s}</span>
            {i < steps.length - 1 && <span className="mx-1 h-px w-6 bg-ink/20 sm:w-10" />}
          </li>
        );
      })}
    </ol>
  );
}
