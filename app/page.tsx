"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loading } from "@/components/app/Loading"
import { Mark } from "@/components/app/Logo"
import { useAuth } from "@/lib/hooks/useAuth"

export default function LoginPage() {
  const { user, loading, error: sessionError, signInWithGoogle } = useAuth()
  const router = useRouter()
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && user) {
      if (user.coupleId) {
        router.replace("/dashboard")
      } else {
        router.replace("/onboarding")
      }
    }
  }, [user, loading, router])

  async function handleSignIn() {
    setError(null)
    setSigningIn(true)
    try {
      await signInWithGoogle()
    } catch {
      setError("No se pudo iniciar sesión. Intentá de nuevo.")
      setSigningIn(false)
    }
  }

  if (loading || user || sessionError) return <Loading error={!!sessionError} />

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+64px)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Mark joined={signingIn} size={168} />
      <div>
        <h1 className="text-[64px] leading-[0.98] font-bold tracking-tight">soulies</h1>
        <p className="mt-3 text-lg text-mute">Solo para Dani y Fran.</p>
        <button onClick={handleSignIn} disabled={signingIn}
          className="mt-10 flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-ink font-semibold text-white disabled:opacity-60">
          <span className="grid size-8 place-items-center rounded-full bg-white"><svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg></span>
          {signingIn ? "Entrando…" : "Entrar con Google"}
        </button>
        {error && <p role="alert" className="mt-3 text-error">{error}</p>}
      </div>
    </main>
  )
}
