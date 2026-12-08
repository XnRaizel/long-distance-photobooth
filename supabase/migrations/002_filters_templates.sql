-- Adds the strip style chosen by Person A (look, template, layout). Run once in Supabase -> SQL Editor.
alter table public.sessions
  add column if not exists filter   text not null default 'bw',
  add column if not exists template text not null default 'classic',
  add column if not exists layout   text not null default 'strip';
