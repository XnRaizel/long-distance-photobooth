import { useState } from 'react';
import { copyText } from '../lib/util';
import { useToast } from './Toast';
import { Button } from './ui';

export function ShareLink({ url, text }: { url: string; text?: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    if (await copyText(url)) {
      toast('Link copied');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Share link"
          className="min-w-0 flex-1 rounded-full border-2 border-ink bg-white px-5 py-3 text-sm font-semibold"
        />
        <Button variant="secondary" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</Button>
      </div>
      {canShare && (
        <Button className="mt-3 w-full sm:w-auto" onClick={() => navigator.share({ title: 'Long-Distance Photobooth', text, url }).catch(() => {})}>
          Share…
        </Button>
      )}
    </div>
  );
}
