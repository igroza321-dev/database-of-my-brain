-- Database of My Brain — Supabase Schema (Полная облачная синхронизация + RLS)
-- Безопасно запускать повторно в Supabase SQL Editor (Project -> SQL Editor -> New query)

create table if not exists public.spaces (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#8b5cf6',
  enable_timeline boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.spaces add column if not exists enable_timeline boolean not null default false;
alter table public.spaces add column if not exists archived boolean not null default false;

create table if not exists public.nodes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id text not null,
  title text not null,
  content text not null default '',
  sources jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  date_start text,
  date_end text,
  x double precision not null default 0,
  y double precision not null default 0,
  color text not null default '#8b5cf6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.nodes add column if not exists tags jsonb not null default '[]'::jsonb;
alter table public.nodes add column if not exists date_start text;
alter table public.nodes add column if not exists date_end text;
alter table public.edges add column if not exists updated_at timestamptz not null default now();

create table if not exists public.zones (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id text not null,
  title text not null,
  color text not null default '#8b5cf6',
  x double precision not null default 0,
  y double precision not null default 0,
  width double precision not null default 380,
  height double precision not null default 260,
  content text not null default '',
  sources jsonb not null default '[]'::jsonb,
  tags jsonb not null default '[]'::jsonb,
  date_start text,
  date_end text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.edges (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null,
  target_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.cards (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  node_id text not null,
  front text not null,
  back text not null,
  ease_factor double precision not null default 2.5,
  interval_days integer not null default 0,
  repetitions integer not null default 0,
  due_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.review_logs (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  node_id text not null,
  quality integer not null,
  previous_ease_factor double precision not null,
  new_ease_factor double precision not null,
  previous_interval_days integer not null,
  new_interval_days integer not null,
  previous_repetitions integer not null,
  new_repetitions integer not null,
  previous_due_at timestamptz not null,
  previous_last_reviewed_at timestamptz,
  reviewed_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.spaces enable row level security;
alter table public.nodes enable row level security;
alter table public.zones enable row level security;
alter table public.edges enable row level security;
alter table public.cards enable row level security;
alter table public.review_logs enable row level security;

drop policy if exists "spaces_own" on public.spaces;
drop policy if exists "nodes_own" on public.nodes;
drop policy if exists "zones_own" on public.zones;
drop policy if exists "edges_own" on public.edges;
drop policy if exists "cards_own" on public.cards;
drop policy if exists "review_logs_own" on public.review_logs;

create policy "spaces_own" on public.spaces for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nodes_own" on public.nodes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "zones_own" on public.zones for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "edges_own" on public.edges for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "cards_own" on public.cards for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "review_logs_own" on public.review_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.spaces, public.nodes, public.zones, public.edges, public.cards, public.review_logs to authenticated;
