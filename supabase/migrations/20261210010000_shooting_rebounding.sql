-- Nuevos atributos de jugador, del 1 al 10 como velocidad, fuerza y resistencia.
alter table public.players
  add column if not exists shooting smallint check (shooting between 1 and 10),
  add column if not exists rebounding smallint check (rebounding between 1 and 10);

comment on column public.players.shooting is 'Eficiencia de tiro (1 a 10)';
comment on column public.players.rebounding is 'Rebotes (1 a 10)';
