import type { Metadata, Viewport } from "next"
import { Onest } from "next/font/google"
import { Toaster } from "sonner"
import { AuthProvider } from "@/lib/hooks/useAuth"
import "./globals.css"

const onest = Onest({ subsets: ["latin"], variable: "--font-onest" })

export const metadata: Metadata = {
  title: "Soulies",
  description: "Planes, deseos y recuerdos de a dos",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Soulies",
  },
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" }

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" className={`${onest.variable} antialiased`}>
      <body>
        <AuthProvider>{children}</AuthProvider>
        <Toaster
          position="bottom-center"
          mobileOffset={{ left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom) + 88px)" }}
          offset={88}
          toastOptions={{ style: { background: "#0e0c12", color: "#fff", border: 0, borderRadius: 24, width: "fit-content", maxWidth: "calc(100% - 32px)", marginInline: "auto", fontFamily: "inherit", fontSize: 15 }, descriptionClassName: "text-white/75!", actionButtonStyle: { background: "#fff", color: "#5b2be0", height: 44, borderRadius: 22, paddingInline: 18, marginLeft: 12, fontSize: 15, fontWeight: 600 } }}
        />
      </body>
    </html>
  )
}
