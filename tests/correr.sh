#!/bin/bash
# Prueba todos los flujos a tamaño iPhone sobre una copia con Firestore en memoria.
# No toca los datos reales ni usa la sesión de nadie. Capturas en tests/capturas.
set -e
cd "$(dirname "$0")/.."
export PUERTO="${PUERTO:-4310}"
COPIA="${TMPDIR:-/tmp}/soulies-pruebas"
mkdir -p "$COPIA"
rsync -a --delete --exclude .git --exclude .next --exclude '.env*' --exclude .vercel --exclude tests/capturas ./ "$COPIA/"
cat > "$COPIA/next.config.ts" <<'CONF'
export default { turbopack: { root: __dirname, resolveAlias: { "firebase/app": "./tests/fake/app.ts", "firebase/auth": "./tests/fake/auth.ts", "firebase/firestore": "./tests/fake/firestore.ts" } } }
CONF
printf 'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=x\nNEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=x\nNEXT_PUBLIC_GOOGLE_MAPS_API_KEY=x\n' > "$COPIA/.env.local"
cd "$COPIA"
npx next build > build.log 2>&1 || { tail -30 build.log; exit 1; }
node node_modules/next/dist/bin/next start -p "$PUERTO" > start.log 2>&1 &
SERVIDOR=$!
trap 'kill $SERVIDOR' EXIT
curl -s --retry 60 --retry-connrefused --retry-delay 1 -o /dev/null "localhost:$PUERTO/"
cd "$OLDPWD"
# Una después de la otra: las dos miden animaciones. `npm test souly` corre sólo ésa.
FALLO=0
for PRUEBA in ${@:-flujo souly}; do node "tests/$PRUEBA.mjs" || FALLO=1; done
exit $FALLO
