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
          className="min-w-0 flex-1 rounded-full border-2 border-ink bg-white px-5 py-3 font-mono text-sm"
        />
        <Button onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</Button>
      </div>
      {canShare && (
        <Button variant="ghost" className="mt-2 px-1!" onClick={() => navigator.share({ title: 'Long-Distance Photobooth', text, url }).catch(() => {})}>
          Share via…
        </Button>
      )}
    </div>
  );
}
