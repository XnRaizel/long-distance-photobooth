import { usePref } from '../lib/prefs';
import { MUTE_KEY, sound } from '../lib/sound';

export function SoundToggle() {
  const [muted, setMuted] = usePref(MUTE_KEY, false);
  return (
    <button
      onClick={() => {
        setMuted(!muted);
        if (muted) setTimeout(() => sound.tick(true), 0); // little confirmation beep when turning on
      }}
      aria-pressed={!muted}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
      className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-white pop-shadow transition hover:bg-rose active:scale-90"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
        {muted ? (
          <path d="m22 9-6 6M16 9l6 6" />
        ) : (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        )}
      </svg>
    </button>
  );
}
