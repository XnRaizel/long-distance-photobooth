import { Link, Route, Routes } from 'react-router';
import { ServerStatus } from './components/ServerStatus';
import { SoundToggle } from './components/SoundToggle';
import { Star } from './components/Star';
import { ToastProvider } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { JoinPage } from './pages/JoinPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <ToastProvider>
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <ServerStatus />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:py-5">
        <Link to="/" className="group flex items-center gap-2 font-display text-lg uppercase tracking-wide sm:text-xl">
          <Star className="h-5 w-5 transition-transform duration-500 group-hover:rotate-90" />
          <span>
            Long-Distance <span className="hidden min-[380px]:inline">Photobooth</span>
          </span>
        </Link>
        <div className="flex items-center gap-4">
          <span className="hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/50 md:block">4 frames · 2 places</span>
          <SoundToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-2 sm:pt-4">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/join/:id" element={<JoinPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="border-t border-ink/10 px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-xs text-ink/50 sm:flex-row">
          <span className="flex items-center gap-2 font-display text-sm uppercase tracking-wide text-ink">
            <Star className="h-3.5 w-3.5" /> Long-Distance Photobooth
          </span>
          <span>Free · No sign-up · Anyone with a strip’s link can see it</span>
        </div>
      </footer>
    </div>
    </ToastProvider>
  );
}
