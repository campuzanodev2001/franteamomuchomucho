const u = { uid: "dani", displayName: "Dani", photoURL: "https://picsum.photos/seed/dani/200", email: "test@example.test" }
let cb: any
export class GoogleAuthProvider {}
export const getAuth = () => ({})
export const onAuthStateChanged = (_: any, f: any) => { cb = f; const out = localStorage.getItem("out"); setTimeout(() => f(out ? null : u), 0); return () => {} }
export const signInWithPopup = async () => { localStorage.removeItem("out"); cb(u) }
export const signOut = async () => { localStorage.setItem("out", "1"); cb(null) }
export type User = typeof u
