import { isFilterId, type FilterId } from './filters';
import { isLayoutId, type LayoutId } from './layouts';
import { isTemplateId, type TemplateId } from './templates';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

export type Session = {
  id: string;
  nameA: string;
  nameB: string | null;
  photosA: string[];
  photosB: string[];
  status: 'waiting' | 'complete';
  finalStripUrl: string | null;
  createdAt: string;
  filter: FilterId;
  template: TemplateId;
  layout: LayoutId;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    // Network failure, server asleep/down, or a CORS rejection (the browser hides which).
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error || `Request failed (${res.status})`);
  return body as T;
}

const normalize = (s: Session): Session => ({
  ...s,
  filter: isFilterId(s.filter) ? s.filter : 'bw',
  template: isTemplateId(s.template) ? s.template : 'classic',
  layout: isLayoutId(s.layout) ? s.layout : 'strip',
});

function photosForm(name: string, photos: Blob[], prefix: string, extra: Record<string, string> = {}) {
  const form = new FormData();
  form.append('name', name);
  Object.entries(extra).forEach(([k, v]) => form.append(k, v));
  photos.forEach((blob, i) => form.append('photos', blob, `${prefix}-${i + 1}.jpg`));
  return form;
}

export const api = {
  health: (signal?: AbortSignal) => request<{ ok: boolean }>('/health', { signal, cache: 'no-store' }),
  createSession: (name: string, photos: Blob[], look: { filter: FilterId; template: TemplateId; layout: LayoutId }) =>
    request<{ id: string }>('/api/sessions', { method: 'POST', body: photosForm(name, photos, 'a', look) }),
  getSession: (id: string) =>
    request<Session>(`/api/sessions/${encodeURIComponent(id)}`, { cache: 'no-store' }).then(normalize),
  completeSession: (id: string, name: string, photos: Blob[]) =>
    request<Session>(`/api/sessions/${encodeURIComponent(id)}/complete`, {
      method: 'POST',
      body: photosForm(name, photos, 'b'),
    }).then(normalize),
  uploadStrip: (id: string, png: Blob) => {
    const form = new FormData();
    form.append('strip', png, 'strip.png');
    return request<{ finalStripUrl: string }>(`/api/sessions/${encodeURIComponent(id)}/strip`, {
      method: 'POST',
      body: form,
    });
  },
};
