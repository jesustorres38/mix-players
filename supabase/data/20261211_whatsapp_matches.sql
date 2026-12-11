-- Partidos con equipos Negro/Blanco sacados del chat de WhatsApp (oct–dic 2026).
-- Ejecutar una sola vez en Supabase → SQL Editor, después de las migraciones
-- (Héctor y JM se crean en 20261210000000_dec9_measurements.sql).
--
-- - Los jugadores se enlazan por nombre. Si no están registrados (Marian,
--   Riccardo, Mattia, Antonio López) se guardan solo con el nombre, como invitados.
-- - Si ya hay un partido en esa fecha, se omite: el script se puede repetir sin duplicar.
-- - mode = 'balanced': los equipos hechos a mano casi siempre buscan el equilibrio.
-- - No hay marcadores en el chat. El 18/11 hubo dos MVPs (Jesus y Franck) y la app
--   solo admite uno, así que queda anotado en notes para elegirlo desde el historial.

do $$
declare
  m record;
  new_id uuid;
begin
  for m in
    select * from (values
      ('2026-10-14'::date, 'Equipos de Jose',
        array['Pancho', 'John', 'Riccardo', 'Matías', 'Damian', 'Marian'],
        array['Konrad', 'Héctor', 'Emanuele', 'Franck', 'Juan', 'Jose']),
      ('2026-10-21'::date, 'Equipos de Jose',
        array['Konrad', 'Juan', 'Damian', 'Jose', 'Emanuele', 'Néstor'],
        array['Pancho', 'Kiran', 'Antonio', 'Franck', 'John', 'Matías']),
      ('2026-11-04'::date, 'Equipos de Damian',
        array['Konrad', 'Jose', 'Marian', 'Kiran', 'Antonio', 'Néstor'],
        array['Pancho', 'Damian', 'Juan', 'Matías', 'John', 'Franck']),
      ('2026-11-18'::date, 'Equipos de Juan (Claude), ajustados por Pancho. MVPs: Jesus y Franck',
        array['Damian', 'Kiran', 'Jose', 'Emanuele', 'Pancho', 'John'],
        array['Juan', 'Matías', 'Franck', 'Néstor', 'Konrad', 'Jesus']),
      ('2026-11-25'::date, 'Equipos de ChatGPT',
        array['John', 'Héctor', 'Emanuele', 'Damian', 'Juan', 'Kiran'],
        array['Pancho', 'Antonio López', 'Franck', 'Jose', 'Mattia', 'Néstor']),
      ('2026-12-02'::date, 'Equipos de ChatGPT',
        array['John', 'Pancho', 'Emanuele', 'Néstor', 'Jose', 'Kiran'],
        array['Konrad', 'Antonio', 'Damian', 'Franck', 'Mattia', 'Juan']),
      ('2026-12-09'::date, 'Equipos de ChatGPT',
        array['John', 'Héctor', 'Antonio', 'Emanuele', 'JM', 'Kiran'],
        array['Konrad', 'Pancho', 'Jose', 'Damian', 'Jesus', 'Juan'])
    ) as t (played_on, notes, black, white)
  loop
    if exists (select 1 from public.matches where played_on = m.played_on) then
      raise notice 'Ya hay un partido el %, se omite.', m.played_on;
      continue;
    end if;

    insert into public.matches (played_on, mode, notes)
    values (m.played_on, 'balanced', m.notes)
    returning id into new_id;

    insert into public.match_players (match_id, player_id, name, team)
    select new_id, p.id, lineup.name, lineup.team
    from (
      select unnest(m.black) as name, 'black' as team
      union all
      select unnest(m.white), 'white'
    ) as lineup
    left join public.players p on lower(p.name) = lower(lineup.name);
  end loop;
end;
$$;
