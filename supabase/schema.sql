-- Long-Distance Photobooth: run this once in Supabase -> SQL Editor -> New query -> Run.

-- 1) Sessions table
create table if not exists public.sessions (
  id              text primary key,                       -- short nanoid, e.g. "k7m2xq9pza"
  name_a          text not null,
  name_b          text,
  photos_a        text[] not null default '{}',           -- public image URLs (1, 4 or 9 depending on layout)
  photos_b        text[] not null default '{}',
  status          text not null default 'waiting'
                  check (status in ('waiting', 'complete')),
  final_strip_url text,
  filter          text not null default 'bw',         -- photo look: normal, bw, noir, sepia, vintage, vivid, faded
  template        text not null default 'classic',    -- strip design: classic, noir, film, cream, starry, blush
  layout          text not null default 'strip',      -- strip (4), single (1), grid2 (2x2), grid3 (3x3)
  created_at      timestamptz not null default now()
);

create index if not exists sessions_created_at_idx on public.sessions (created_at);

-- Lock the table down: with RLS on and NO policies, the public "anon" key can't read or write it.
-- Only the backend (service role key, which bypasses RLS) can.
alter table public.sessions enable row level security;

-- Give ONLY the backend's service role access through the Data API
-- (needed when "Grant API access to new tables automatically" is off; harmless if it's on).
revoke all on public.sessions from anon, authenticated;
grant select, insert, update, delete on public.sessions to service_role;

-- 2) Public storage bucket "photos" (same as creating it in the dashboard with "Public bucket" ON).
--    10 MB per-file cap and image-only MIME types as a second line of defense.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
