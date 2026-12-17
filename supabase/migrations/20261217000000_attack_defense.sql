-- Los atributos de juego pasan a ser Ataque, Defensa, Rebotes y Resistencia.
-- Ataque arranca con la eficiencia de tiro y Defensa con la media de velocidad y fuerza.

alter table public.players
  add column if not exists attack smallint check (attack between 1 and 10),
  add column if not exists defense smallint check (defense between 1 and 10);

update public.players set
  attack = shooting,
  defense = round(coalesce((speed + strength) / 2.0, speed, strength));

alter table public.players
  drop column speed,
  drop column strength,
  drop column shooting;

comment on column public.players.attack is 'Ataque (1 a 10)';
comment on column public.players.defense is 'Defensa (1 a 10)';

-- Votaciones: mismas columnas que los perfiles.
alter table public.ratings
  add column if not exists attack smallint check (attack between 1 and 10),
  add column if not exists defense smallint check (defense between 1 and 10),
  drop column speed,
  drop column strength,
  drop column shooting;

-- p_ratings: [{ "player_id": "p-jose", "attack": 7, ..., "position": "Center" }, ...]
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

  insert into public.ratings (round_id, rated_player_id, attack, defense, rebounding, endurance, position)
  select distinct on (r.player_id)
    inv.round_id, r.player_id, r.attack, r.defense, r.rebounding, r.endurance, r.position
  from jsonb_to_recordset(p_ratings)
    as r (player_id text, attack smallint, defense smallint, rebounding smallint, endurance smallint, position text)
  where r.player_id <> inv.player_id
    and exists (select 1 from public.rating_invites i where i.round_id = inv.round_id and i.player_id = r.player_id)
    and num_nonnulls(r.attack, r.defense, r.rebounding, r.endurance, r.position) > 0;

  update public.rating_invites set submitted = true where token = p_token;
end;
$$;

revoke execute on function public.submit_ratings(text, jsonb) from public;
grant execute on function public.submit_ratings(text, jsonb) to anon, authenticated;
