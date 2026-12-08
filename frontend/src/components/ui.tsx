import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Star } from './Star';

type Variant = 'primary' | 'secondary' | 'ghost';
const styles: Record<Variant, string> = {
  primary: 'bg-pink text-ink border-2 border-ink pop-shadow hover:-translate-y-0.5 hover:bg-[#ff7aa6] active:translate-y-0.5 active:shadow-none',
  secondary: 'bg-butter text-ink border-2 border-ink pop-shadow hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none',
  ghost: 'bg-transparent text-ink underline underline-offset-4 hover:no-underline',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-display font-bold text-base transition disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]} ${className}`}
    />
  );
}

export function Heading({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`font-display font-bold leading-[1.05] text-[2.6rem] sm:text-6xl ${className}`}>{children}</h1>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-bold text-ink">
      <Star className="h-3 w-3 text-pink" /> {children}
    </p>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Star className={`${className} animate-spin [animation-duration:1.6s]`} />;
}

export function Notice({ title, children, tone = 'error' }: { title: string; children?: ReactNode; tone?: 'error' | 'info' }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`p-5 ${tone === 'error' ? 'card' : 'rounded-3xl border-2 border-ink/20 bg-white/70'}`}>
      <p className="font-display text-2xl font-bold">{title}</p>
      {children && <div className="mt-2 text-sm leading-relaxed text-ink/80">{children}</div>}
    </div>
  );
}
