-- Votación de fin de temporada: cada jugador recibe un enlace privado y
-- puntúa al resto. Los votos son anónimos: en `ratings` no queda rastro de
-- quién votó (ni id, ni hora, ni orden secuencial).

create table public.rating_rounds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  closes_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Un enlace por jugador y votación. Sin hora de envío, para que no se pueda
-- cruzar con los votos.
create table public.rating_invites (
  token text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  round_id uuid not null references public.rating_rounds (id) on delete cascade,
  player_id text not null references public.players (id) on delete cascade,
  submitted boolean not null default false,
  unique (round_id, player_id)
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rating_rounds (id) on delete cascade,
  rated_player_id text not null references public.players (id) on delete cascade,
  speed smallint check (speed between 1 and 10),
  strength smallint check (strength between 1 and 10),
  endurance smallint check (endurance between 1 and 10),
  shooting smallint check (shooting between 1 and 10),
  rebounding smallint check (rebounding between 1 and 10),
  position text check (position in ('Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'))
);
create index ratings_round_idx on public.ratings (round_id);

-- Solo los admins ven y gestionan votaciones. Nadie escribe votos directamente:
-- solo a través de submit_ratings().
alter table public.rating_rounds enable row level security;
alter table public.rating_invites enable row level security;
alter table public.ratings enable row level security;

create policy "rating_rounds: admins leen" on public.rating_rounds
  for select to authenticated using ((select private.is_admin()));
create policy "rating_rounds: admins insertan" on public.rating_rounds
  for insert to authenticated with check ((select private.is_admin()));
create policy "rating_rounds: admins editan" on public.rating_rounds
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "rating_rounds: admins borran" on public.rating_rounds
  for delete to authenticated using ((select private.is_admin()));

create policy "rating_invites: admins leen" on public.rating_invites
  for select to authenticated using ((select private.is_admin()));
create policy "rating_invites: admins insertan" on public.rating_invites
  for insert to authenticated with check ((select private.is_admin()));

-- Ni los admins ven los votos mientras la votación está abierta: si no, viendo
-- quién acaba de votar se podría deducir qué votó.
create policy "ratings: admins leen al cerrar" on public.ratings
  for select to authenticated using (
    (select private.is_admin())
    and exists (select 1 from public.rating_rounds r where r.id = round_id and r.closes_at <= now())
  );

-- Crea una votación con un enlace para cada jugador registrado.
create or replace function public.create_rating_round(p_name text, p_closes_at timestamptz)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Solo los administradores pueden crear votaciones' using errcode = '42501';
  end if;
  if p_closes_at <= now() then
    raise exception 'La fecha de cierre tiene que ser futura' using errcode = '22023';
  end if;

  insert into public.rating_rounds (name, closes_at) values (trim(p_name), p_closes_at) returning id into new_id;
  insert into public.rating_invites (round_id, player_id) select new_id, id from public.players;
  return new_id;
end;
$$;

revoke execute on function public.create_rating_round(text, timestamptz) from public, anon;
grant execute on function public.create_rating_round(text, timestamptz) to authenticated;

-- Las dos funciones siguientes son la única puerta para quien abre un enlace.
-- Son SECURITY DEFINER a propósito: el token hace de contraseña.

-- Datos del formulario para un token. status: 'open' | 'submitted' | 'closed'.
create or replace function public.get_rating_form(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  inv public.rating_invites;
  rnd public.rating_rounds;
begin
  select * into inv from public.rating_invites where token = p_token;
  if not found then
    raise exception 'Enlace no válido' using errcode = 'P0002';
  end if;
  select * into rnd from public.rating_rounds where id = inv.round_id;

  return jsonb_build_object(
    'roundName', rnd.name,
    'closesAt', rnd.closes_at,
    'raterName', (select name from public.players where id = inv.player_id),
    'status', case when inv.submitted then 'submitted' when rnd.closes_at <= now() then 'closed' else 'open' end,
    'players', case when inv.submitted or rnd.closes_at <= now() then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'nationality', p.nationality) order by p.name)
      from public.rating_invites i
      join public.players p on p.id = i.player_id
      where i.round_id = inv.round_id and i.player_id <> inv.player_id
    ), '[]'::jsonb) end
  );
end;
$$;

-- Guarda los votos de un token, una sola vez.
-- p_ratings: [{ "player_id": "p-jose", "speed": 7, ..., "position": "Center" }, ...]
create or replace function public.submit_ratings(p_token text, p_ratings jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.rating_invites;
begin
  select * into inv from public.rating_invites where token = p_token for update;
  if not found then
    raise exception 'Enlace no válido' using errcode = 'P0002';
  end if;
  if inv.submitted then
    raise exception 'Este enlace ya se usó para votar' using errcode = 'P0001';
  end if;
  if (select closes_at from public.rating_rounds where id = inv.round_id) <= now() then
    raise exception 'La votación ya está cerrada' using errcode = 'P0001';
  end if;

  insert into public.ratings (round_id, rated_player_id, speed, strength, endurance, shooting, rebounding, position)
  select distinct on (r.player_id)
    inv.round_id, r.player_id, r.speed, r.strength, r.endurance, r.shooting, r.rebounding, r.position
  from jsonb_to_recordset(p_ratings)
    as r (player_id text, speed smallint, strength smallint, endurance smallint, shooting smallint, rebounding smallint, position text)
  where r.player_id <> inv.player_id
    and exists (select 1 from public.rating_invites i where i.round_id = inv.round_id and i.player_id = r.player_id)
    and num_nonnulls(r.speed, r.strength, r.endurance, r.shooting, r.rebounding, r.position) > 0;

  update public.rating_invites set submitted = true where token = p_token;
end;
$$;

revoke execute on function public.get_rating_form(text) from public;
revoke execute on function public.submit_ratings(text, jsonb) from public;
grant execute on function public.get_rating_form(text) to anon, authenticated;
grant execute on function public.submit_ratings(text, jsonb) to anon, authenticated;
