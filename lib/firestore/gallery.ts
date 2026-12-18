import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore"
import imageCompression from "browser-image-compression"
import { db } from "@/lib/firebase"
import type { GalleryPhoto } from "@/lib/types"

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!

function galleryCol(coupleId: string, activityId: string) {
  return collection(db, "couples", coupleId, "activities", activityId, "gallery")
}

async function uploadToCloudinary(
  file: File,
  folder: string
): Promise<{ url: string; publicId: string }> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
  })

  const formData = new FormData()
  formData.append("file", compressed)
  formData.append("upload_preset", UPLOAD_PRESET)
  formData.append("folder", folder)

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: formData }
  )

  if (!res.ok) throw new Error("Error al subir la imagen")

  const data = await res.json()
  return { url: data.secure_url as string, publicId: data.public_id as string }
}

/** Cloudinary baja la imagen de la web y guarda una copia propia. */
export async function copyHeroPhoto(coupleId: string, id: string, imageUrl: string): Promise<string> {
  const body = new FormData()
  body.append("file", imageUrl)
  body.append("upload_preset", UPLOAD_PRESET)
  body.append("folder", `couple-goals/${coupleId}/${id}/hero`)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, { method: "POST", body })
  if (!res.ok) throw new Error("No se pudo copiar la imagen")
  return (await res.json()).secure_url
}

/** Upload a hero image for an activity. Returns the Cloudinary URL (does NOT add to gallery). */
export async function uploadHeroPhoto(
  coupleId: string,
  activityId: string,
  file: File
): Promise<string> {
  const { url } = await uploadToCloudinary(
    file,
    `couple-goals/${coupleId}/${activityId}/hero`
  )
  return url
}

/** Sube la foto de perfil y devuelve su dirección. */
export const uploadProfilePhoto = async (coupleId: string, file: File) =>
  (await uploadToCloudinary(file, `couple-goals/${coupleId}/profile`)).url

/** Tope del plan gratis de Cloudinary para un video. */
export const MAX_VIDEO_MB = 100

/** Un video va entero, sin comprimir: puede tardar, así que avisa cuánto lleva (0 a 1). */
function uploadVideo(file: File, folder: string, onProgress: (done: number) => void): Promise<{ url: string; publicId: string }> {
  const body = new FormData()
  body.append("file", file)
  body.append("upload_preset", UPLOAD_PRESET)
  body.append("folder", folder)
  // fetch no informa el avance de una subida.
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest()
    req.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`)
    req.responseType = "json"
    req.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total) }
    req.onload = () => (req.status === 200 && req.response?.secure_url ? resolve({ url: req.response.secure_url, publicId: req.response.public_id }) : reject(new Error("Error al subir el video")))
    req.onerror = () => reject(new Error("Error al subir el video"))
    req.send(body)
  })
}

/** Sube una foto o un video a la galería de un plan hecho. */
export async function uploadMedia(
  coupleId: string,
  activityId: string,
  uid: string,
  file: File,
  onProgress: (done: number) => void
): Promise<void> {
  const folder = `couple-goals/${coupleId}/${activityId}`
  const { url, publicId } = await (file.type.startsWith("video/") ? uploadVideo(file, folder, onProgress) : uploadToCloudinary(file, folder))

  await addDoc(galleryCol(coupleId, activityId), {
    url,
    cloudinaryId: publicId,
    uploadedBy: uid,
    uploadedAt: serverTimestamp(),
  })
}

export function subscribeGallery(
  coupleId: string,
  activityId: string,
  onData: (photos: GalleryPhoto[]) => void
): () => void {
  return onSnapshot(galleryCol(coupleId, activityId), (snap) => {
    // La recién subida todavía no tiene hora del servidor: va al final.
    const at = (p: GalleryPhoto) => p.uploadedAt?.toMillis() ?? Infinity
    onData(snap.docs.map((d) => ({ id: d.id, ...d.data() } as GalleryPhoto)).sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b))))
  })
}

export async function deletePhoto(
  coupleId: string,
  activityId: string,
  photoId: string,
  cloudinaryId?: string,
  video = false
): Promise<void> {
  // Delete from Cloudinary first (best-effort — don't block on failure)
  if (cloudinaryId) {
    try {
      await fetch("/api/cloudinary-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cloudinaryId, video }),
      })
    } catch {
      // Non-fatal: Firestore doc is still removed below
    }
  }

  await deleteDoc(doc(galleryCol(coupleId, activityId), photoId))
}
