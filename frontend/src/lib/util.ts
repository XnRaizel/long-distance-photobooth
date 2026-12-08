export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friend';

export function stripFilename(nameA: string, nameB: string) {
  return `photobooth-${slug(nameA)}-${slug(nameB)}.png`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for older browsers / non-secure contexts.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Remember on this device which strips I started / have already seen printed. */
const key = (kind: string, id: string) => `pb:${kind}:${id}`;
export const local = {
  markOwner: (id: string) => localStorage.setItem(key('owner', id), '1'),
  isOwner: (id: string) => localStorage.getItem(key('owner', id)) === '1',
  markSeen: (id: string) => localStorage.setItem(key('seen', id), '1'),
  hasSeen: (id: string) => localStorage.getItem(key('seen', id)) === '1',
};

export const shareUrl = (id: string) => `${window.location.origin}/join/${id}`;
