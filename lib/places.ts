import type { ActivityLocation } from "@/lib/types"

interface Place { formatted_address?: string; name?: string; geometry?: { location?: { lat(): number; lng(): number } } }
interface Autocomplete { addListener(event: "place_changed", fn: () => void): { remove(): void }; getPlace(): Place }
interface PlacesLib { Autocomplete: new (input: HTMLInputElement, options: object) => Autocomplete }

let loading: Promise<PlacesLib | null> | null = null

function loadPlaces(): Promise<PlacesLib | null> {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (!key) return Promise.resolve(null)
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script")
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places&language=es`
    script.async = true
    script.onload = () => resolve((window as unknown as { google?: { maps?: { places?: PlacesLib } } }).google?.maps?.places ?? null)
    script.onerror = () => { loading = null; resolve(null) }
    document.head.appendChild(script)
  })
  return loading
}

/** Sugiere lugares mientras se escribe. Si Maps no carga, el campo sigue sirviendo como texto. */
export function attachPlaces(input: HTMLInputElement, onPlace: (l: ActivityLocation) => void): () => void {
  let stop = () => {}
  let cancelled = false
  loadPlaces().then((places) => {
    if (!places || cancelled) return
    const ac = new places.Autocomplete(input, { fields: ["formatted_address", "name", "geometry.location"] })
    const listener = ac.addListener("place_changed", () => {
      const { name, formatted_address, geometry } = ac.getPlace()
      const address = name && formatted_address && !formatted_address.startsWith(name) ? `${name}, ${formatted_address}` : formatted_address || name
      const at = geometry?.location
      if (address) onPlace({ address, ...(at ? { lat: at.lat(), lng: at.lng() } : {}) })
    })
    stop = () => listener.remove()
  })
  return () => { cancelled = true; stop(); document.querySelectorAll(".pac-container").forEach((n) => n.remove()) }
}
