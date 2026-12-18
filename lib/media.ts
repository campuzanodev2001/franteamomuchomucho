/*
 * Fotos y videos viajan como direcciones. Un video de Cloudinary se reconoce por la suya,
 * y su cuadro inicial es la misma dirección pedida como imagen.
 */
const VIDEO = /(res\.cloudinary\.com\/[^/]+\/video\/upload\/)(?!so_0)/

export const isVideo = (url?: string | null) => !!url && VIDEO.test(url)

/** El primer cuadro de un video. Una foto queda igual. */
export const still = (url: string, width = 900) =>
  isVideo(url) ? url.replace(VIDEO, `$1so_0,f_jpg,q_auto,w_${width}/`).replace(/\.\w+$/, ".jpg") : url

/** Copia liviana que abre cualquier navegador, para cuando el original no se puede reproducir. */
export const playable = (url: string) => url.replace(VIDEO, "$1f_mp4,vc_h264,q_auto,w_1280/").replace(/\.\w+$/, ".mp4")
