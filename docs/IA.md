# IA, fotos y precios

Wishlist, compras y planes. Pregunta si le falta algo, deja ajustar y no guarda nada hasta que se toca Guardar.

## Modelos y cupo gratis
- Buscar en Google: `gemini-2.5-flash-lite`, el único que lo permite con la clave gratis (los demás dan 429).
- Conversar: `gemini-3.5-flash-lite` y, si tarda 2,5 s, también `gemini-3.1-flash-lite`. `askJson` reintenta una vez si los dos fallan rápido.
- Cupo por día y por proyecto de Google (AI Studio, 2026-12-18): **20** búsquedas y 500 consultas a cada modelo de conversación, con 15 por minuto. Se renueva a las 9:00 de España.
- Cada pedido gasta 1 búsqueda y unas 2 consultas.
- Sin búsqueda los planes salen igual, pero sin confirmar: la app lo avisa y no inventa fechas.

## Productos
- Salen de Google, Amazon e IKEA. El modelo sólo elige por número: precio, foto y link vienen de la tienda. Tarda unos 10 s.
- No dejan leer sus páginas: Zara, El Corte Inglés, Decathlon, Fnac, PcComponentes, Carrefour, Leroy Merlin, idealo y eBay. El `robots.txt` de MediaMarkt y Lidl no permite usar su buscador.
- Amazon se lee del HTML de su buscador: puede romperse si lo cambian o bloquear a los servidores de Vercel.

## Fotos de planes
- Orden: web oficial del lugar, Wikipedia en inglés (dos consultas para todos los planes) y, si faltan, el buscador de Wikimedia. Los planes tardan hasta 20 s.
- Wikimedia corta tras pocas consultas seguidas: se respeta su pausa; no sondearla con scripts.
- Openverse sin registro da sólo 10 búsquedas por día.

## Por mejorar
- Agrega ideas que no se pidieron: a "esquiar en La Molina" le sumó el Park Güell.
- Cada tanto se cuela un logo o una foto que no pega.
- Idea sin decidir: reservar las 20 búsquedas para planes; wishlist y compras ya tienen Amazon e IKEA.
