/** Compact progress: numbered dots; only the current step's label shows on phones. */
export function StepBar({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="mb-5 flex items-center gap-2 font-display text-sm font-bold sm:mb-8" aria-label="Progress">
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? 'now' : 'todo';
        return (
          <li key={s} className="flex items-center gap-2" aria-current={state === 'now' ? 'step' : undefined}>
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-xs ${state === 'todo' ? 'border-ink/25 bg-white text-ink/40' : state === 'now' ? 'border-ink bg-pink text-ink' : 'border-ink bg-mint text-ink'}`}>
              {state === 'done' ? '✓' : i + 1}
            </span>
            <span className={`whitespace-nowrap ${state === 'now' ? 'text-ink' : 'hidden text-ink/40 sm:inline'}`}>{s}</span>
            {i < steps.length - 1 && <span className="h-0.5 w-4 rounded-full bg-ink/20 sm:mx-1 sm:w-10" />}
          </li>
        );
      })}
    </ol>
  );
}
