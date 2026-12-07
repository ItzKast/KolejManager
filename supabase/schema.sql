-- =============================================================================
-- KolejManager — Supabase Database Schema
-- =============================================================================
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.
-- It creates the `inventory_items` table, indexes, auto-updated timestamps,
-- Row Level Security policies for Room-Code syncing, and Realtime publication.
-- =============================================================================

-- 1. Enable UUID extension (usually enabled by default in Supabase)
create extension if not exists "pgcrypto";

-- 2. Create the main inventory table
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  name text not null check (char_length(trim(name)) > 0),
  category text not null default 'Other'
    check (category in ('Food', 'Toiletries', 'Clothes', 'Other')),
  tracking_mode text not null default 'level'
    check (tracking_mode in ('count', 'level')),
  -- Exact Count Mode fields
  quantity integer not null default 1 check (quantity >= 0),
  unit text not null default 'pcs',
  min_threshold integer not null default 2 check (min_threshold >= 0),
  -- Amount / Level Mode field
  level text not null default 'full'
    check (level in ('full', 'half', 'low', 'empty')),
  -- Smart "Bring From Home" Packing List fields
  manual_bring boolean not null default false,
  is_one_off boolean not null default false,
  packed boolean not null default false,
  bring_qty integer not null default 1 check (bring_qty >= 1),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Indexes for fast room-scoped queries
create index if not exists idx_inventory_items_room_id
  on public.inventory_items (room_id);

create index if not exists idx_inventory_items_room_updated
  on public.inventory_items (room_id, updated_at desc);

-- 4. Automatically refresh updated_at on every row update
create or replace function public.set_inventory_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_inventory_items_updated_at on public.inventory_items;
create trigger trg_inventory_items_updated_at
  before update on public.inventory_items
  for each row
  execute function public.set_inventory_updated_at();

-- 5. Enable Row Level Security (RLS)
-- KolejManager uses a passwordless Room Code (+ optional PIN hashed client-side
-- into `room_id`) so your iPhone and iPad can pair instantly without email login.
-- For personal single-user/shared-room use, treat your Room Code + PIN like a
-- shared secret passphrase.
alter table public.inventory_items enable row level security;

drop policy if exists "Allow room sync read" on public.inventory_items;
create policy "Allow room sync read"
  on public.inventory_items
  for select
  to anon, authenticated
  using (char_length(room_id) >= 4);

drop policy if exists "Allow room sync insert" on public.inventory_items;
create policy "Allow room sync insert"
  on public.inventory_items
  for insert
  to anon, authenticated
  with check (char_length(room_id) >= 4);

drop policy if exists "Allow room sync update" on public.inventory_items;
create policy "Allow room sync update"
  on public.inventory_items
  for update
  to anon, authenticated
  using (char_length(room_id) >= 4)
  with check (char_length(room_id) >= 4);

drop policy if exists "Allow room sync delete" on public.inventory_items;
create policy "Allow room sync delete"
  on public.inventory_items
  for delete
  to anon, authenticated
  using (char_length(room_id) >= 4);

-- 6. Enable Realtime updates (including DELETE events filtered by room_id)
alter table public.inventory_items replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'inventory_items'
  ) then
    alter publication supabase_realtime add table public.inventory_items;
  end if;
end $$;
