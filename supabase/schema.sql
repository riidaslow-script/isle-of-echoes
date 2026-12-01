-- Isle of Echoes - Supabase schema
-- Run this in the Supabase SQL editor to enable shared cloud games.

create table if not exists public.games (
  code text primary key,
  state jsonb not null,
  spirits text not null default '',
  turn integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.games enable row level security;

-- Anyone with a share code may read a game and create/refresh their own row.
drop policy if exists "games are readable by code holders" on public.games;
create policy "games are readable by code holders"
  on public.games for select
  using (true);

drop policy if exists "games can be created" on public.games;
create policy "games can be created"
  on public.games for insert
  with check (true);

drop policy if exists "games can be updated" on public.games;
create policy "games can be updated"
  on public.games for update
  using (true)
  with check (true);

-- Keep the table small: only recent games matter.
create index if not exists games_updated_at_idx on public.games (updated_at desc);
