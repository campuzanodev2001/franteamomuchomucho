"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth"
import { auth } from "@/lib/firebase"
import { getUserProfile, createUserProfile, updateUserPhotoURL } from "@/lib/firestore/users"
import type { UserProfile } from "@/lib/types"

interface AuthState {
  user: UserProfile | null
  firebaseUser: User | null
  loading: boolean
  error: Error | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  updateUser: (patch: Partial<UserProfile>) => void
}

const provider = new GoogleAuthProvider()

function setSessionCookies(uid: string, coupleId: string | null) {
  const maxAge = 60 * 60 * 24 * 30 // 30 days
  document.cookie = `uid=${uid}; path=/; max-age=${maxAge}; SameSite=Lax`
  if (coupleId) {
    document.cookie = `couple_id=${coupleId}; path=/; max-age=${maxAge}; SameSite=Lax`
  } else {
    document.cookie = `couple_id=; path=/; max-age=0`
  }
}

function clearSessionCookies() {
  document.cookie = `uid=; path=/; max-age=0`
  document.cookie = `couple_id=; path=/; max-age=0`
}

/** Firestore no avisa si se queda esperando: mejor un error con reintento que una carga eterna. */
function withTimeout<T>(work: Promise<T>, ms = 12_000): Promise<T> {
  return Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))])
}

async function loadProfile(fbUser: User): Promise<UserProfile | null> {
  const profile = await getUserProfile(fbUser.uid)
  if (!profile) {
    await createUserProfile(fbUser.uid, fbUser.displayName ?? "", fbUser.photoURL ?? undefined)
    return getUserProfile(fbUser.uid)
  }
  if (fbUser.photoURL && profile.photoURL !== fbUser.photoURL) {
    // La foto de Google se sincroniza aparte: no tiene que frenar la entrada.
    updateUserPhotoURL(fbUser.uid, fbUser.photoURL).catch(() => {})
    return { ...profile, photoURL: fbUser.photoURL }
  }
  return profile
}

const AuthContext = createContext<AuthState | null>(null)

/**
 * Una sola sesión para toda la app. Cada pantalla leía el perfil por su cuenta y
 * desde Safari 26.5 la segunda lectura seguida queda colgada unos 30 segundos
 * (firebase-js-sdk#9789).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => onAuthStateChanged(auth, async (fbUser) => {
    setError(null)
    if (!fbUser) {
      setFirebaseUser(null)
      setUser(null)
      clearSessionCookies()
      setLoading(false)
      return
    }
    try {
      const profile = await withTimeout(loadProfile(fbUser))
      setSessionCookies(fbUser.uid, profile?.coupleId ?? null)
      setFirebaseUser(fbUser)
      setUser(profile)
    } catch (e) {
      setError(e as Error)
    }
    setLoading(false)
  }), [])

  const coupleId = user?.coupleId
  useEffect(() => {
    if (firebaseUser && coupleId !== undefined) setSessionCookies(firebaseUser.uid, coupleId)
  }, [coupleId, firebaseUser])

  async function signInWithGoogle() {
    await signInWithPopup(auth, provider)
  }

  async function signOut() {
    await firebaseSignOut(auth)
    setUser(null)
    setFirebaseUser(null)
    clearSessionCookies()
  }

  function updateUser(patch: Partial<UserProfile>) {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  return <AuthContext value={{ user, firebaseUser, loading, error, signInWithGoogle, signOut, updateUser }}>{children}</AuthContext>
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext)
  if (!state) throw new Error("useAuth necesita AuthProvider")
  return state
}
