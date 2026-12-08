import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Star } from './Star';

type Variant = 'primary' | 'secondary' | 'ghost';
const styles: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:bg-black',
  secondary: 'bg-transparent text-ink border-2 border-ink hover:bg-ink hover:text-paper',
  ghost: 'bg-transparent text-ink underline underline-offset-4 hover:no-underline',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold uppercase tracking-wider text-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}

export function Heading({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`font-display uppercase leading-[0.92] tracking-tight text-5xl sm:text-7xl ${className}`}>{children}</h1>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-ink/70">
      <Star className="h-3 w-3" /> {children}
    </p>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Star className={`${className} animate-spin [animation-duration:1.6s]`} />;
}

export function Notice({ title, children, tone = 'error' }: { title: string; children?: ReactNode; tone?: 'error' | 'info' }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-2xl border-2 p-5 ${tone === 'error' ? 'border-ink bg-white' : 'border-ink/20 bg-white/60'}`}>
      <p className="font-display text-2xl uppercase">{title}</p>
      {children && <div className="mt-2 text-sm leading-relaxed text-ink/80">{children}</div>}
    </div>
  );
}
