# Soulies: guía para agentes

App web privada para una pareja, Dani y Fran (antes "Nuestros Planes"): planes, wishlist, compras, calendario y recuerdos. La usan instalada en el iPhone. **Los datos son reales.**

## Por dónde empezar
1. `ESTADO.md`: dónde estamos, qué sigue, qué decidió el usuario. Es local (fuera de git, porque el repo es público); si no está, preguntar antes de asumir.
2. Este archivo: mapa del código, reglas y comandos.
3. Sólo si la tarea lo toca: `docs/DATOS.md` (Firestore) · `docs/IA.md` (asistente, fotos y precios).

## Reglas
- Nunca probar escrituras contra Firestore real: lo comparte la versión publicada. Para probar está `npm test`, con datos en memoria.
- Commit, push, despliegue y cambios en `firestore.rules`: sólo si el usuario lo pide.
- Textos de la app en español rioplatense. Precios en euros.
- Fechas: el día se guarda como medianoche UTC y la hora aparte, en `time`. Usar siempre `lib/dates.ts`.
- Firestore se toca sólo desde `lib/firestore/`.
- Colores y fuente: los de `app/globals.css` (`ink`, `mute`, `soft`, `line`, `brand`, `tint`, y `error` para eliminar). Los nombres `surface`, `primary`, etc. son viejos: no usarlos en código nuevo.
- Borrar lo que deje de usarse; no dejar documentos de planes ya cumplidos.
- Al terminar, actualizar `ESTADO.md`. Si cambió la estructura, también este archivo.

## Stack
Next.js 16 (App Router), React 19, Tailwind 4, framer-motion, Firebase Auth + Firestore (SDK de cliente), Cloudinary, web-push, Gemini. Publicada en Vercel.

## Mapa
| Quiero tocar… | Está en |
|---|---|
| Login, alta de pareja, invitación | `app/page.tsx`, `app/onboarding/`, `app/join/[code]/` |
| Sesión y redirecciones | `lib/hooks/useAuth.tsx` (única, no crear otra), `proxy.ts` |
| Navegación, qué hoja o detalle se abre | `components/app/App.tsx`, por URL: `?v=planes&plan=…`, `?list=…&item=…` |
| Inicio | `Home`, `CoupleHeader`, `Countdown`, `Calendar` |
| Planes | `Plans`, `PlanDetail`, `PlanForm`, `PhotoPicker` |
| Wishlist y compras | `Lists`, `ItemDetail`, `ItemForm`, `PhotoField` |
| Próximo encuentro | `MeetingForm` |
| Ajustes y foto de perfil | `Settings` |
| Barra de abajo | `Nav` |
| Hojas que salen de un botón | `Sheet` (`Origin` dice de qué botón) |
| Piezas visuales | `shapes` (círculo↔corazón, `Photo`, `Collage`, `Rating`), `ui`, `Logo`, `Loading` |
| Fotos que se deslizan y galería | `Carousel` (guarda qué foto se ve de cada plan), `Viewer`, `useZoom` (todos sus gestos), `Clip` (videos) |
| Respuesta al toque | `data-press` y `app/globals.css`: no usar `whileTap` |
| IA dentro de los formularios | `Assistant` → `app/api/suggest` → `lib/suggest.ts`, `lib/gemini.ts` |
| Souly (hablarle o escribirle) | `SoulyOrb` (esfera y botón), `Souly` (conversación), `SoulyCard`, `useSouly` (estado y guardado), `useRecorder` (micrófono), `lib/soulyCards.ts` (dudas, qué se puede guardar) → `app/api/souly` → `lib/souly.ts`, `lib/session.ts` |
| Fotos de planes | `app/api/photos` → `findPhotos` en `lib/suggest.ts` → `lib/photos.ts` |
| Portada: elegir, sacar, agregar después | `PhotoPicker`, `CoverForm` (`saveCover`) |
| Nombre, precio y foto desde un link | `lib/previewLink.ts` → `app/api/link-preview` → `lib/fetchPreview.ts`, `lib/linkPreview.ts` |
| Mapa, lugares, calendario `.ics` | `lib/utils.ts`, `lib/places.ts`, `app/api/calendar` |
| Avisos push | `lib/notifications.ts`, `lib/hooks/usePushNotifications.ts`, `app/api/push-notify`, `public/sw.js` |
| Datos en vivo y tipos | `lib/hooks/useCoupleData.ts`, `lib/firestore/`, `lib/types.ts` |

Los componentes sin ruta están en `components/app/`. `app/activity/[id]` sólo redirige: lo usan avisos viejos, no borrar.

## Comandos
- `npm test`: compila una copia aparte y recorre todos los flujos a tamaño iPhone (unos 4 minutos; necesita Chrome). `npm test souly` corre sólo el asistente. Las herramientas comunes están en `tests/base.mjs`. Capturas en `tests/capturas/`. Para correr dos a la vez: otro `TMPDIR` y otro `PUERTO`.
- `npx tsc --noEmit` · `npx eslint app lib components proxy.ts`
- `npm run dev` usa los datos reales: sólo mirar.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
