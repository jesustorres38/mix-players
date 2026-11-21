# Basket Miércoles 20h

Aplicación de una sola página para el grupo de baloncesto de los miércoles. Pega la lista de WhatsApp, identifica a los jugadores, genera dos equipos y copia el resultado al grupo.

```bash
npm install
npm run dev     # desarrollo
npm test        # pruebas
npm run build   # producción
```

Los jugadores están en `src/data/players.json`. Ese archivo es de solo lectura para la web, y los invitados solo existen durante la sesión actual.
