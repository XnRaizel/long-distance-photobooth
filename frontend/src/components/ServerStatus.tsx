import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { Spinner } from './ui';

type State = 'hidden' | 'slow' | 'awake' | 'down';

/** Render's free tier sleeps after ~15 min idle; the first request can take 30-60s. Ping early and explain the wait. */
export function ServerStatus() {
  const [state, setState] = useState<State>('hidden');

  useEffect(() => {
    let cancelled = false;
    let wasSlow = false;
    const set = (s: State) => !cancelled && setState(s);
    const slowTimer = setTimeout(() => {
      wasSlow = true;
      set('slow');
    }, 1500);

    (async () => {
      const deadline = Date.now() + 120_000;
      while (!cancelled && Date.now() < deadline) {
        try {
          await api.health(AbortSignal.timeout(15_000));
          clearTimeout(slowTimer);
          if (wasSlow) {
            set('awake');
            setTimeout(() => set('hidden'), 2500);
          }
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      clearTimeout(slowTimer);
      set('down');
    })();

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  if (state === 'hidden') return null;
  const text = {
    slow: 'Waking up server… free hosting naps when idle, this can take up to a minute.',
    awake: 'Server is awake. You’re good to go!',
    down: 'Can’t reach the server right now. Please refresh in a minute.',
  }[state];
  return (
    <div
      role="status"
      className={`sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-semibold uppercase tracking-wider ${state === 'down' ? 'bg-red-700 text-white' : 'bg-ink text-paper'}`}
    >
      {state === 'slow' && <Spinner className="h-3.5 w-3.5 shrink-0" />}
      {text}
    </div>
  );
}
