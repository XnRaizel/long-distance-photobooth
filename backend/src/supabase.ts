import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

// Service-role client: bypasses Row Level Security. Server-side ONLY.
export const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type SessionRow = {
  id: string;
  name_a: string;
  name_b: string | null;
  photos_a: string[];
  photos_b: string[];
  status: 'waiting' | 'complete';
  final_strip_url: string | null;
  created_at: string;
  filter: string | null;
  template: string | null;
  layout: string | null;
};

export function toDto(row: SessionRow) {
  return {
    id: row.id,
    nameA: row.name_a,
    nameB: row.name_b,
    photosA: row.photos_a ?? [],
    photosB: row.photos_b ?? [],
    status: row.status,
    finalStripUrl: row.final_strip_url,
    createdAt: row.created_at,
    filter: row.filter ?? 'bw',
    template: row.template ?? 'classic',
    layout: row.layout ?? 'strip',
  };
}

/** Upload a buffer to the public bucket and return its public URL. */
export async function uploadPublic(path: string, body: Buffer, contentType: string, upsert = false) {
  const { error } = await supabase.storage
    .from(config.bucket)
    .upload(path, body, { contentType, upsert, cacheControl: '31536000' });
  if (error) throw new Error(`Storage upload failed for ${path}: ${error.message}`);
  return supabase.storage.from(config.bucket).getPublicUrl(path).data.publicUrl;
}

export async function removeFiles(paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(config.bucket).remove(paths);
  if (error) console.warn('[storage] cleanup failed:', error.message);
}

export async function getSessionRow(id: string): Promise<SessionRow | null> {
  const { data, error } = await supabase.from('sessions').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`DB read failed: ${error.message}`);
  return data as SessionRow | null;
}

/** Startup self-check: tells you early if the table or bucket is missing. */
export async function checkSupabase() {
  const { error: dbError } = await supabase.from('sessions').select('id, filter, template, layout').limit(1);
  if (dbError) {
    const fix = /filter|template|layout/.test(dbError.message) ? 'supabase/migrations/002_filters_templates.sql' : 'supabase/schema.sql';
    console.warn(`[supabase] Can't read table "sessions": ${dbError.message}\n  -> Run ${fix} in the Supabase SQL Editor.`);
  }
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket(config.bucket);
  if (bucketError || !bucket) {
    console.warn(`[supabase] Bucket "${config.bucket}" not found, trying to create it...`);
    const { error } = await supabase.storage.createBucket(config.bucket, { public: true });
    if (error) console.warn(`[supabase] Could not create bucket: ${error.message}`);
    else console.log(`[supabase] Created public bucket "${config.bucket}".`);
  } else if (!bucket.public) {
    console.warn(`[supabase] Bucket "${config.bucket}" is PRIVATE. Make it public, or images won't load.`);
  }
  if (!dbError) console.log('[supabase] Connected OK.');
}
