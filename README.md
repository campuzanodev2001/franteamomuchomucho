# Soulies

App privada de pareja: planes, wishlist, lista de compras, calendario y recuerdos, sincronizados en vivo entre dos iPhones.

¿Vas a trabajar en el código? Empezá por [`AGENTS.md`](AGENTS.md): mapa, reglas y comandos. Detalle técnico en [`docs/DATOS.md`](docs/DATOS.md) y [`docs/IA.md`](docs/IA.md).

## Levantarla
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # todos los flujos, con datos de prueba
```

Variables en `.env.local`:

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_MESSAGING_SENDER_ID`, `_APP_ID` | Sesión y datos |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Subir fotos |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Borrar fotos (opcional) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Buscar lugares y mapa |
| `GEMINI_API_KEY` | Asistente de IA |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Avisos push. Sin la privada no se envía ninguno: así conviene en local |

## Publicarla
Vercel publica lo que llega a `main`. Las reglas de Firestore van aparte: `firebase deploy --only firestore:rules`. Cada dominio nuevo se autoriza en Firebase, Authentication > Dominios autorizados.
