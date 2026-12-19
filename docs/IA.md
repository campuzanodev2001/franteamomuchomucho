# IA, fotos y precios

Wishlist, compras y planes. Pregunta si le falta algo, deja ajustar y no guarda nada hasta que se toca Guardar.

## Planes: contar o pedir
- Lo primero que decide el modelo es `when`: `past` o `upcoming` (cuentan algo que ya hicieron o ya decidieron), `idea` (anotar algo sin fecha) o `suggest` (piden propuestas).
- En los tres primeros no pregunta ni busca: devuelve un `draft` que completa el formulario, con fotos. Tarda 2 a 5 s y no gasta búsquedas de Google.
- Las fechas relativas ("el viernes pasado") salen de un calendario ya calculado que va en el pedido (`calendar` en `lib/suggest.ts`): los modelos chicos se equivocan sumando días.

## Modelos y cupo gratis
- Buscar en Google: `gemini-2.5-flash-lite`, el único que lo permite con la clave gratis (los demás dan 429).
- Conversar: `gemini-3.5-flash-lite` y, si tarda 2,5 s, también `gemini-3.1-flash-lite`. `askJson` reintenta una vez si los dos fallan rápido.
- Cupo por día y por proyecto de Google (AI Studio, 2026-12-18): **20** búsquedas y 500 consultas a cada modelo de conversación, con 15 por minuto. Se renueva a las 9:00 de España.
- Cada pedido de propuestas gasta 1 búsqueda y unas 2 consultas.
- Sin búsqueda los planes salen igual, pero sin confirmar: la app lo avisa y no inventa fechas.

## Productos
- Salen de Google, Amazon e IKEA. El modelo sólo elige por número: precio, foto y link vienen de la tienda. Tarda unos 10 s.
- No dejan leer sus páginas: Zara, El Corte Inglés, Decathlon, Fnac, PcComponentes, Carrefour, Leroy Merlin, idealo y eBay. El `robots.txt` de MediaMarkt y Lidl no permite usar su buscador.
- Amazon se lee del HTML de su buscador: puede romperse si lo cambian o bloquear a los servidores de Vercel.

## Fotos de planes
- Orden: retrato del artista (Deezer, sin clave, perdona hasta dos letras en nombres largos), web oficial del lugar, Wikipedia en inglés (dos consultas para todos los planes), tapas de discos y, si faltan, el buscador de Wikimedia. Los planes tardan hasta 20 s.
- Buscar a mano (`findPhotos`) usa el mismo orden: la IA primero decide si es un artista, un local o una actividad. Gasta 1 consulta y tarda 2 a 10 s. Si no aparece nada, usa una de las 20 búsquedas de Google y saca las fotos de esas páginas.
- Google Imágenes no se puede usar: su API para apps no admite clientes nuevos y cierra el 2027-01-01.
- Wikimedia corta tras pocas consultas seguidas: se respeta su pausa; no sondearla con scripts.
- Openverse sin registro da sólo 10 búsquedas por día.

## Por mejorar
- Agrega ideas que no se pidieron: a "esquiar en La Molina" le sumó el Park Güell.
- Cada tanto se cuela un logo o una foto que no pega.
- Idea sin decidir: reservar las 20 búsquedas para planes; wishlist y compras ya tienen Amazon e IKEA.

## Souly
- Le cuentan varias cosas juntas, hablando o escribiendo, y las separa en tarjetas: planes, deseos y compras. Un botón guarda todas las que están listas. Cada tarjeta busca sus fotos o productos por su cuenta, de a tres a la vez.
- **Límites para que no sea una IA general:** el modelo sólo completa campos cortos (`REPLY` en `lib/souly.ts`), que el servidor recorta y revisa. Las respuestas que se leen las escribe la app (`answer` en `useSouly.ts`). Pide sesión de Firebase y admite 60 pedidos por persona y por hora, contados en la memoria del servidor.
- **Dudas:** las de fechas, notas y regalos sorpresa las arma la app (`doubtOf` en `lib/soulyCards.ts`), de a una. El modelo sólo pregunta si no se entiende qué es algo. "Mayo" vuelve como un rango de días, nunca como un día inventado.
- **Voz:** se graba y se manda el audio a Gemini. No usar el reconocimiento de voz de Safari: en iOS 27 deja de oír después de la primera vez (webkit.org/b/321436). El micrófono sólo anda con https o en localhost.
- Busca productos en Amazon e IKEA, sin Google (`quick`). Sólo pedir propuestas de planes gasta una de las 20 búsquedas del día.
- Cada pedido gasta 1 consulta, más 1 por cada plan y 2 por cada producto que busca.
- El borrador queda en el teléfono hasta que se guarda. Cada cosa se guarda con un id fijo: reintentar no duplica.
- No se usó una librería de chat (AI Elements, assistant-ui): están hechas para texto libre y traen su propio sistema visual.
