-- MVP del partido (opcional). Apunta a la fila de match_players, así vale
-- también para invitados y garantiza que el MVP jugó ese partido.
alter table public.matches
  add column mvp_id bigint references public.match_players (id) on delete set null;

create or replace function public.check_match_mvp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.mvp_id is not null and not exists (
    select 1 from public.match_players where id = new.mvp_id and match_id = new.id
  ) then
    raise exception 'El MVP tiene que haber jugado este partido' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger matches_check_mvp before insert or update of mvp_id on public.matches
  for each row execute function public.check_match_mvp();
