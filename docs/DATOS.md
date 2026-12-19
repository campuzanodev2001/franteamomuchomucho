# Datos en Firestore

Tipos en `lib/types.ts`, acceso en `lib/firestore/`, permisos en `firestore.rules`.

```
users/{uid}                     displayName, photoURL, coupleId
invites/{code}                  coupleId, createdBy, expiresAt (7 días), usedBy
couples/{id}                    members[], roles{}, memberNames{}, memberPhotos{}
  activities/{planId}           name, importance, status, photoUrl, date?, time?, approx?, location?, link?, createdBy, completedAt?
    reviews/{uid}               rating, comment? (una por persona)
    gallery/{fotoId}            url, cloudinaryId, uploadedBy (hasta 5 entre fotos y videos, lo limita la pantalla; un video se reconoce por su url, `lib/media.ts`)
  config/relationship           since
  config/about                  {uid: ciudad, talles, gustos}
  config/wishlist, shopping     items: {id: ListItem}
  config/countdown              targetDate (próximo encuentro)
  pushSubscriptions/{uid}       subscription
```

- **Estado de un plan:** `todo` es idea (sin fecha), `confirmed` tiene fecha futura, `done` ya pasó. Sale de la fecha al guardar; uno hecho no vuelve atrás.
- **Fechas:** `date` es medianoche UTC y `time` va aparte. Leerla en hora local corre el día.
- **Día que no recuerdan:** `approx: "month"` es que sólo saben el mes; `date` queda en el día 1 y no se muestra como día ni sale en el calendario. Un plan hecho puede no tener `date`.
- **Listas:** son un mapa dentro de un solo documento. Escribir siempre por artículo (`saveItem`, `setBoughtBy`) para no pisar lo que agrega la otra persona.
- **Links:** `title` es el nombre en la tienda. Los guardados antes no lo tienen: se completa al abrir el artículo.
- **`boughtBy`:** en wishlist, quién lo regala, y no se le muestra a quien lo pidió. En compras, quién lo compró.
- **Foto de perfil:** la elegida vive en `couples.memberPhotos`; el login con Google sólo actualiza `users.photoURL`.
- **Campos nuevos:** opcionales, porque la versión publicada lee los mismos documentos.
