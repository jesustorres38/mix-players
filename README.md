# Basket Miércoles 20h

Aplicación de una sola página para el grupo de baloncesto de los miércoles. Pega la lista de WhatsApp, identifica a los jugadores, genera dos equipos y copia el resultado al grupo.

```bash
npm install
npm run dev     # desarrollo
npm test        # pruebas
npm run build   # producción
```

## Base de datos (Supabase)

Los jugadores y el historial de partidos se guardan en Supabase. El esquema está en `supabase/migrations/`.

1. En Supabase → SQL Editor, ejecuta `supabase/migrations/20261124000000_init.sql`.
2. Copia `.env.example` a `.env.local` y rellena la URL y la clave publicable del proyecto (añade las mismas variables en Netlify).
3. Crea tu usuario en Authentication → Users y hazlo admin:
   `insert into public.admins (user_id) select id from auth.users where email = 'tu@email.com';`

Cualquiera puede ver jugadores e historial; solo los admins (tras entrar con el enlace por email) pueden guardar partidos, resultados y perfiles.

Sin las variables de entorno la app sigue funcionando con `src/data/players.json` y sin historial.
