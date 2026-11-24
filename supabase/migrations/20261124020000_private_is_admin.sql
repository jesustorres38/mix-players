-- Security Advisor: las funciones SECURITY DEFINER del esquema public se
-- pueden llamar por la API (/rest/v1/rpc). is_admin() pasa a un esquema
-- privado que la API no expone; las políticas la siguen usando.

create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Las políticas pasan a usar la función privada.
alter policy "players: admins insertan" on public.players with check ((select private.is_admin()));
alter policy "players: admins editan" on public.players using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "players: admins borran" on public.players using ((select private.is_admin()));

alter policy "matches: admins insertan" on public.matches with check ((select private.is_admin()));
alter policy "matches: admins editan" on public.matches using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "matches: admins borran" on public.matches using ((select private.is_admin()));

alter policy "match_players: admins insertan" on public.match_players with check ((select private.is_admin()));
alter policy "match_players: admins editan" on public.match_players using ((select private.is_admin())) with check ((select private.is_admin()));
alter policy "match_players: admins borran" on public.match_players using ((select private.is_admin()));

create or replace function public.save_match(p_mode text, p_lineup jsonb, p_played_on date default current_date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if not private.is_admin() then
    raise exception 'Solo los administradores pueden guardar partidos' using errcode = '42501';
  end if;

  insert into public.matches (mode, played_on) values (p_mode, p_played_on) returning id into new_id;

  insert into public.match_players (match_id, player_id, name, team)
  select new_id, item ->> 'player_id', item ->> 'name', item ->> 'team'
  from jsonb_array_elements(p_lineup) as item;

  return new_id;
end;
$$;

drop function public.is_admin();

-- rls_auto_enable() la crea Supabase (activa RLS en tablas nuevas) y se
-- ejecuta como event trigger; nadie necesita llamarla por la API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
