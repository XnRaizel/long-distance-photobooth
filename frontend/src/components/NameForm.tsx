import { useState, type FormEvent } from 'react';
import { Star } from './Star';
import { Button } from './ui';

const SAVED = 'pb:name';

export function NameForm({ cta, onSubmit }: { cta: string; onSubmit: (name: string) => void }) {
  const [name, setName] = useState(() => localStorage.getItem(SAVED) ?? '');
  const trimmed = name.replace(/\s+/g, ' ').trim();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    localStorage.setItem(SAVED, trimmed);
    onSubmit(trimmed);
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
      <label className="sr-only" htmlFor="name">
        Your name
      </label>
      <input
        id="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={30}
        autoComplete="given-name"
        placeholder="Your name"
        className="min-w-0 flex-1 rounded-full border-2 border-ink bg-white px-5 py-3 text-base font-semibold outline-none focus:ring-4 focus:ring-pink/50"
      />
      <Button type="submit" disabled={!trimmed}>
        <Star className="h-4 w-4" /> {cta}
      </Button>
    </form>
  );
}
