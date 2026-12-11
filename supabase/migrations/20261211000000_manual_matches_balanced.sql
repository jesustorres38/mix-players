-- Los partidos importados del chat de WhatsApp se guardaron con mode = 'manual'.
-- Los equipos hechos a mano casi siempre buscan el equilibrio: pasan a 'balanced'.
update public.matches set mode = 'balanced' where mode = 'manual';
