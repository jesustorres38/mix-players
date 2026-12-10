-- Medidas tomadas en el partido del 9 de diciembre de 2026 (también en src/data/players.json).

-- Jugadores nuevos. Si ya se crearon desde la app con otro id, se conserva el existente.
insert into public.players (id, name)
select v.id, v.name
from (values ('p-hector', 'Héctor'), ('p-jm', 'JM')) as v (id, name)
where not exists (select 1 from public.players p where lower(p.name) = lower(v.name))
on conflict do nothing;

-- Altura (cm) y peso (kg). Se busca por nombre para cubrir jugadores creados desde la app.
update public.players p
set height = v.height, weight = v.weight
from (values
  ('Konrad', 202, 117),
  ('Juan', 175, 88),
  ('Emanuele', 186, 92),
  ('Héctor', 185, 81),
  ('Jose', 185, 84),
  ('Kiran', 177, 77),
  ('Damian', 176, 85),
  ('John', 193, 107),
  ('Pancho', 188, 99),
  ('Jesus', 180, 80),
  ('Antonio', 169, 76),
  ('JM', 178, 79)
) as v (name, height, weight)
where lower(p.name) = lower(v.name);
