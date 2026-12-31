import type { Metadata, Viewport } from "next"
import {
  Bricolage_Grotesque,
  Figtree,
  JetBrains_Mono,
  Noto_Sans_Sinhala,
} from "next/font/google"

import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import "./globals.css"

const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
})

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
})

const notoSinhala = Noto_Sans_Sinhala({
  subsets: ["sinhala"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sinhala",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Jetpack Cat — Personal AI Assistant",
  description:
    "A clean, friendly personal AI assistant powered by free AI providers (Gemini, Groq, Cerebras, OpenRouter) with automatic backup.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
}

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0D0C0F",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "dark antialiased",
        figtree.variable,
        bricolage.variable,
        jetbrainsMono.variable,
        notoSinhala.variable
      )}
    >
      <body className="min-h-dvh overflow-x-hidden bg-background font-sans text-foreground">
        <TooltipProvider delay={180}>{children}</TooltipProvider>
      </body>
    </html>
  )
}
