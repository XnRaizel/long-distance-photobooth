import { useState } from 'react';
import { sound } from '../lib/sound';
import { Star } from './Star';

/**
 * The finished strip. With `animate`, it slides out of a photobooth slot like a fresh print,
 * with a synced printer sound.
 */
export function PrintedStrip({ src, alt, animate, wide, onPrinted }: { src: string; alt: string; animate: boolean; wide?: boolean; onPrinted?: () => void }) {
  const [loaded, setLoaded] = useState(false);
  const printing = animate && loaded;
  return (
    <div className="flex flex-col items-center">
      {/* Machine face with the slot */}
      <div className={`relative z-10 rounded-t-[22px] bg-ink px-5 pb-4 pt-4 text-paper shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] ${wide ? 'w-[min(560px,92vw)]' : 'w-[min(340px,88vw)]'}`}>
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.25em] text-paper/70">
          <span className="flex items-center gap-1.5">
            <Star className="h-3 w-3" /> Photobooth
          </span>
          <span className="flex items-center gap-2">
            {printing ? 'Printing' : 'Ready'}
            <span className={`h-2 w-2 rounded-full ${printing ? 'animate-pulse bg-red-500' : 'bg-emerald-400'}`} />
          </span>
        </div>
        <div className="mt-3 h-3 rounded-full bg-black shadow-[inset_0_2px_4px_rgba(0,0,0,0.9)]" />
      </div>
      {/* Strip emerging below the slot */}
      <div className={`-mt-2.5 overflow-hidden pt-1 ${wide ? 'w-[min(500px,82vw)]' : 'w-[min(290px,76vw)]'}`}>
        <img
          src={src}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onAnimationStart={() => sound.printer()}
          onAnimationEnd={onPrinted}
          className={`block w-full shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)] ${animate ? (loaded ? 'animate-print' : 'invisible') : ''}`}
        />
      </div>
    </div>
  );
}
