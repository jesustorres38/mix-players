-- Basket Miércoles: jugadores e historial de partidos.
-- Ejecutar una vez en Supabase → SQL Editor (o con `supabase db push`).

-- Administradores: solo los usuarios listados aquí pueden escribir datos.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Jugadores registrados.
create table public.players (
  id text primary key default ('p-' || gen_random_uuid()::text),
  name text not null check (length(trim(name)) > 0),
  height smallint check (height between 140 and 230),
  weight smallint check (weight between 40 and 180),
  position text check (position in ('Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center')),
  nationality text,
  speed smallint check (speed between 1 and 10),
  strength smallint check (strength between 1 and 10),
  endurance smallint check (endurance between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index players_name_key on public.players (lower(name));

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger players_touch before update on public.players
  for each row execute function public.touch_updated_at();

-- Partidos.
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  played_on date not null default current_date,
  mode text not null,
  black_score smallint check (black_score >= 0),
  white_score smallint check (white_score >= 0),
  notes text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index matches_played_on_idx on public.matches (played_on desc, created_at desc);

-- Quién jugó en cada equipo. player_id es null para invitados; name guarda
-- el nombre tal y como se jugó aquel día.
create table public.match_players (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches (id) on delete cascade,
  player_id text references public.players (id) on delete set null,
  name text not null,
  team text not null check (team in ('black', 'white'))
);
create index match_players_match_idx on public.match_players (match_id);
create index match_players_player_idx on public.match_players (player_id);

-- Guarda un partido y sus equipos en una sola transacción.
-- p_lineup: [{ "player_id": "p-jose" | null, "name": "Jose", "team": "black" }, ...]
create or replace function public.save_match(p_mode text, p_lineup jsonb, p_played_on date default current_date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo los administradores pueden guardar partidos' using errcode = '42501';
  end if;

  insert into public.matches (mode, played_on) values (p_mode, p_played_on) returning id into new_id;

  insert into public.match_players (match_id, player_id, name, team)
  select new_id, item ->> 'player_id', item ->> 'name', item ->> 'team'
  from jsonb_array_elements(p_lineup) as item;

  return new_id;
end;
$$;

-- Seguridad: todo el mundo puede leer; solo administradores pueden escribir.
alter table public.admins enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;

create policy "admins: cada usuario ve si es admin" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

create policy "players: lectura pública" on public.players
  for select to anon, authenticated using (true);
create policy "players: admins insertan" on public.players
  for insert to authenticated with check ((select public.is_admin()));
create policy "players: admins editan" on public.players
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "players: admins borran" on public.players
  for delete to authenticated using ((select public.is_admin()));

create policy "matches: lectura pública" on public.matches
  for select to anon, authenticated using (true);
create policy "matches: admins insertan" on public.matches
  for insert to authenticated with check ((select public.is_admin()));
create policy "matches: admins editan" on public.matches
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "matches: admins borran" on public.matches
  for delete to authenticated using ((select public.is_admin()));

create policy "match_players: lectura pública" on public.match_players
  for select to anon, authenticated using (true);
create policy "match_players: admins insertan" on public.match_players
  for insert to authenticated with check ((select public.is_admin()));
create policy "match_players: admins editan" on public.match_players
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "match_players: admins borran" on public.match_players
  for delete to authenticated using ((select public.is_admin()));

revoke execute on function public.save_match(text, jsonb, date) from public, anon;
grant execute on function public.save_match(text, jsonb, date) to authenticated;

-- Jugadores iniciales (copiados de src/data/players.json).
insert into public.players (id, name, height, weight, position, nationality, speed, strength, endurance) values
  ('p-jose', 'Jose', 185, 85, 'Small Forward', 'Spain', 7, 8, 6),
  ('p-emanuele', 'Emanuele', 181, 78, 'Shooting Guard', 'Italy', 8, 6, 8),
  ('p-nestor', 'Néstor', 188, 89, 'Power Forward', 'Spain', 6, 8, 7),
  ('p-pancho', 'Pancho', 179, 82, 'Point Guard', 'Argentina', 7, 7, 7),
  ('p-damian', 'Damian', 184, 81, 'Shooting Guard', 'Argentina', 8, 7, 8),
  ('p-matias', 'Matías', 177, 74, 'Point Guard', 'Uruguay', 9, 6, 9),
  ('p-franck', 'Franck', 192, 94, 'Center', 'France', 5, 9, 6),
  ('p-juan', 'Juan', 186, 83, 'Small Forward', 'Colombia', 8, 7, 8),
  ('p-kiran', 'Kiran', 176, 72, 'Point Guard', 'India', 9, 5, 8),
  ('p-konrad', 'Konrad', 195, 96, 'Center', 'Germany', 6, 9, 7),
  ('p-john', 'John', 189, 88, 'Power Forward', 'United Kingdom', 6, 8, 6),
  ('p-antonio', 'Antonio', 183, 80, 'Shooting Guard', 'Spain', 7, 7, 7),
  ('p-armin', 'Armin', 191, 90, 'Power Forward', 'Germany', 7, 8, 7),
  ('p-jesus', 'Jesus', null, null, null, null, null, null, null)
on conflict (id) do nothing;
