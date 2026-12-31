"use client"

import * as React from "react"
import { motion } from "motion/react"
import { PanelRightIcon, SettingsIcon } from "lucide-react"

import type { ProviderStatusResponse } from "@/lib/ai/config"
import { CatAvatar } from "@/components/cat/cat-avatar"
import { cn } from "@/lib/utils"

interface CatHeaderProps {
  providerStatus: ProviderStatusResponse | null
  active: boolean
  onPetCat: () => void
  onOpenSettings: (tab?: "brain" | "style" | "keys") => void
  onOpenMobilePanel: () => void
  onNewChat: () => void
}

function LiveClock() {
  const [time, setTime] = React.useState<string>("")

  React.useEffect(() => {
    const update = () => {
      setTime(
        new Intl.DateTimeFormat(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }).format(new Date())
      )
    }
    update()
    const id = window.setInterval(update, 15_000)
    return () => window.clearInterval(id)
  }, [])

  if (!time) return null

  return (
    <span
      className="hidden font-mono text-xs font-medium text-muted-foreground tabular-nums sm:inline"
      aria-label={`Current time ${time}`}
    >
      {time}
    </span>
  )
}

export function CatHeader({
  providerStatus,
  active,
  onPetCat,
  onOpenSettings,
  onOpenMobilePanel,
  onNewChat,
}: CatHeaderProps) {
  const isOnline = (providerStatus?.configuredCount ?? 0) > 0
  const hasPersonalKey = Boolean(
    providerStatus?.providers.some((p) => p.hasPersonalKey)
  )

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 0.8, 0.2, 1] }}
      className="relative z-10 mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-3 pt-3 pb-2.5 sm:px-5 sm:pt-4"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <CatAvatar
          size="md"
          active={active}
          onClick={onPetCat}
          ariaLabel="Pet Jetpack Cat"
        />
        <motion.button
          type="button"
          onClick={onNewChat}
          whileHover={{ x: 1 }}
          whileTap={{ scale: 0.98 }}
          className="cat-focus flex min-w-0 cursor-pointer flex-col rounded-xl pr-2 text-left"
        >
          <span
            translate="no"
            className="font-heading truncate text-lg font-bold tracking-tight text-[#FFF8EB]"
          >
            Jetpack{" "}
            <span className="bg-[linear-gradient(90deg,#FFD147_0%,#FF9E1B_100%)] bg-clip-text text-transparent">
              Cat
            </span>
          </span>
          <span className="truncate text-[11px] leading-none text-muted-foreground">
            Personal AI · English &amp; සිංහල
          </span>
        </motion.button>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <LiveClock />

        <motion.button
          type="button"
          onClick={() => onOpenSettings("keys")}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 460, damping: 28 }}
          title={
            isOnline
              ? hasPersonalKey
                ? "Using your personal API key(s) — click to manage"
                : `${providerStatus?.configuredCount ?? 0}/2 shared free AI provider(s) active — click to add your own key`
              : "Preview mode — click to paste a free Gemini or Groq key"
          }
          className={cn(
            "cat-focus hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors md:inline-flex",
            isOnline
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/18"
              : "border-amber-300/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/18"
          )}
        >
          <span className="relative flex size-2 items-center justify-center" aria-hidden="true">
            {isOnline && (
              <motion.span
                animate={{ scale: [1, 1.85, 1], opacity: [0.65, 0, 0.65] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 rounded-full bg-emerald-400"
              />
            )}
            <span
              className={cn(
                "relative size-1.5 rounded-full",
                isOnline ? "bg-emerald-400" : "bg-amber-300"
              )}
            />
          </span>
          <span>{isOnline ? "Online" : "Ready"}</span>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => onOpenSettings("brain")}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: "spring", stiffness: 460, damping: 26 }}
          aria-label="Open Settings"
          className="cat-pill cat-focus group inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground transition-colors hover:border-amber-300/40 hover:bg-accent"
        >
          <SettingsIcon className="size-4 text-primary transition-transform duration-300 group-hover:rotate-45" />
          <span className="hidden sm:inline">Settings</span>
        </motion.button>

        <motion.button
          type="button"
          onClick={onOpenMobilePanel}
          whileTap={{ scale: 0.92 }}
          aria-label="Open Chats"
          className="cat-pill cat-focus inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:border-amber-300/40 hover:bg-accent lg:hidden"
        >
          <PanelRightIcon className="size-4 text-primary" />
        </motion.button>
      </div>
    </motion.header>
  )
}
