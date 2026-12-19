const BASE = "https://generativelanguage.googleapis.com/v1beta/models"
// Los dos responden en 1-2 s en el plan gratis. Si uno está saturado, sigue el otro.
const CHAT = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
// El único que busca en Google sin facturación activada.
const SEARCH = "gemini-2.5-flash-lite"

interface Response {
  candidates?: {
    content?: { parts?: { text?: string }[] }
    groundingMetadata?: { groundingChunks?: { web?: { uri: string } }[] }
  }[]
}

/** Lo que se le manda al modelo: texto o una grabación. */
export type Part = { text: string } | { inlineData: { mimeType: string; data: string } }

async function call(model: string, body: object, ms: number): Promise<Response> {
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  })
  if (!res.ok) throw new Error(`${model}: ${res.status}`)
  return res.json()
}

const textOf = (r: Response) => r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? ""

export async function askJson<T>(system: string, prompt: string | Part[], schema: object): Promise<T> {
  const start = Date.now()
  try {
    return await race<T>(system, prompt, schema)
  } catch (e) {
    console.warn("[gemini]", ((e as AggregateError).errors ?? [e]).map((x: Error) => x.message).join(" | "))
    // Un fallo rápido suele ser saturación de un momento. Si ya se esperó mucho, no vale la pena.
    if (Date.now() - start > 8_000) throw e
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    return race<T>(system, prompt, schema)
  }
}

async function race<T>(system: string, prompt: string | Part[], schema: object): Promise<T> {
  const run = async (model: string) => JSON.parse(textOf(await call(model, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: typeof prompt === "string" ? [{ text: prompt }] : prompt }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.3 },
  }, 12_000))) as T

  // Si el primero falla o pasa de 2,5 s, arranca el segundo y gana el que conteste antes.
  let done = false
  const first = run(CHAT[0]).then((r) => { done = true; return r })
  const wait = new Promise<void>((resolve) => setTimeout(resolve, 2_500))
  const second = Promise.race([wait, first.then(() => {}, () => {})]).then(() => (done ? first : run(CHAT[1])))
  return Promise.any([first, second])
}

/** Busca en Google. Si falla o no queda cupo, devuelve vacío y siguen las otras fuentes. */
export async function searchWeb(prompt: string, ms: number): Promise<{ text: string; urls: string[] }> {
  try {
    const r = await call(SEARCH, { contents: [{ role: "user", parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }, ms)
    const urls = r.candidates?.[0]?.groundingMetadata?.groundingChunks?.flatMap((c) => c.web?.uri ?? []) ?? []
    return { text: textOf(r), urls: urls.slice(0, 10) }
  } catch (e) {
    console.warn("[suggest] sin búsqueda web:", (e as Error).message)
    return { text: "", urls: [] }
  }
}
