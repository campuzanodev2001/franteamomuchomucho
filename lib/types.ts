import { Timestamp } from "firebase/firestore"

// Auth & Users
export interface UserProfile {
  uid: string
  displayName: string
  photoURL?: string
  coupleId: string | null
  createdAt: Timestamp
}

// Couple
export interface Couple {
  members: string[]
  roles: Record<string, "owner" | "member">
  memberNames: Record<string, string>
  memberPhotos: Record<string, string>
  createdAt: Timestamp
}

// Invite
export interface Invite {
  coupleId: string
  createdBy: string
  creatorName?: string
  creatorPhoto?: string
  createdAt: Timestamp
  expiresAt: Timestamp
  usedBy: string | null
}

// Activity
export type ImportanceLevel = "low" | "medium" | "urgent"
export type ActivityStatus = "todo" | "confirmed" | "done"

export interface ActivityLocation {
  address: string
  lat?: number
  lng?: number
}

export interface Activity {
  id: string
  name: string
  photoUrl: string
  importance: ImportanceLevel
  status: ActivityStatus
  date?: Timestamp
  time?: string
  /** Sólo recuerdan el mes: `date` es el día 1 y no se muestra como día. */
  approx?: "month"
  location?: ActivityLocation
  createdBy: string
  createdAt: Timestamp
  completedAt?: Timestamp
  /** Web del plan: entradas, reserva, información. */
  link?: string
}

// Review
export interface Review {
  rating: number
  comment?: string
  author: string
  authorName: string
  authorPhotoUrl?: string
  createdAt: Timestamp
}

// Gallery
export interface GalleryPhoto {
  id: string
  url: string
  cloudinaryId?: string
  uploadedBy: string
  uploadedAt: Timestamp
}

// Config
export interface CountdownConfig {
  targetDate: Timestamp
  updatedBy: string
  updatedAt: Timestamp
}

// Wishlist y compras. Viven en couples/{id}/config/{lista}, como mapa `items`.
export interface ItemLink {
  url: string
  store: string
  price: number | null
  image: string | null
  /** Nombre del producto en la tienda. Los links viejos no lo tienen; null es que la tienda no lo da. */
  title?: string | null
}

export interface ListItem {
  id: string
  name: string
  links: ItemLink[]
  /** Precio a mano, para cuando ningún link lo informa. */
  price: number | null
  /** Foto subida a mano. Manda sobre la de la tienda. */
  photo: string | null
  addedBy: string
  createdAt: number
  /** Wishlist: quién lo regala (no se le muestra al dueño). Compras: quién lo compró. */
  boughtBy: string | null
}

export type ListName = "wishlist" | "shopping"

/** Datos de cada persona, visibles para la otra. Viven en config/about, por uid. */
export interface About { city: string; clothes: string; shoes: string; ring: string; likes: string }

// Sugerencias del asistente
export interface ProductPick { name: string; why: string; url: string; store: string; price: number; image: string }
export interface PlanPick { name: string; why: string; place: string; date: string; time: string; url: string; images: string[] }
/** `offline`: no hubo búsqueda en internet, así que nada está confirmado. */
export type Suggestion<T> = { question: string; options: string[] } | { name: string; items: T[]; offline?: boolean } | { draft: PlanDraft }
/** Un plan que ya hicieron o ya decidieron, entendido de una frase. `date` vacía: no dijeron el día. */
export interface PlanDraft { when: "past" | "upcoming" | "idea"; name: string; place: string; date: string; time: string; url: string; images: string[] }

// Souly, el asistente: lo que entendió de lo que le contaron.
export type SoulyKind = "plan" | "wish" | "buy"
export interface SoulyNote {
  /** 0 es algo nuevo; si no, el número de la tarjeta que corrige. */
  n: number
  kind: SoulyKind
  /** `search`: no saben qué hacer y piden propuestas. */
  when: "past" | "upcoming" | "idea" | "search"
  name: string
  /** Entre qué días fue o va a ser. Iguales si se sabe el día; vacíos si no dijeron nada. */
  from: string
  to: string
  time: string
  place: string
  rating: number
  comment: string
  /** Qué buscar en las tiendas o, en `search`, qué propuestas piden. Vacío: no hace falta buscar. */
  query: string
  /** De quién es el deseo. */
  owner: "me" | "partner"
  /** Es un regalo para la otra persona, que usa la misma app. */
  secret: boolean
  question: string
  options: string[]
}
/** `edit`: piden cambiar algo ya guardado. `off`: no es un plan, un deseo ni una compra. */
export interface SoulyReply { heard: string; scope: "ok" | "edit" | "off" | "unclear"; ignored: boolean; notes: SoulyNote[]; remove: number[] }
