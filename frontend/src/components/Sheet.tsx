import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Phone bottom sheet. Light backdrop so the live camera stays visible while you pick. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Portal to <body>: an animated (transformed) ancestor would otherwise trap position:fixed.
  return createPortal(
    <div className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/20 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`absolute inset-x-0 bottom-0 max-h-[60dvh] overflow-y-auto rounded-t-3xl border-2 border-b-0 border-ink bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-300 ease-out ${open ? 'translate-y-0 shadow-[0_-20px_50px_-20px_rgba(0,0,0,0.4)]' : 'translate-y-full'}`}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/15" />
        <div className="mb-4 flex items-center justify-between">
          <p className="font-display text-2xl font-bold">{title}</p>
          <button onClick={onClose} className="rounded-full border-2 border-ink bg-pink px-4 py-1 font-display text-sm font-bold text-ink active:scale-95">
            Done
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
