"use client"

import * as React from "react"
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

  return (
    <header className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-3 pt-3 pb-2.5 sm:px-5 sm:pt-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <CatAvatar
          size="md"
          active={active}
          onClick={onPetCat}
          ariaLabel="Pet Jetpack Cat"
        />
        <button
          type="button"
          onClick={onNewChat}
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
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <LiveClock />

        <button
          type="button"
          onClick={() => onOpenSettings("keys")}
          title={
            isOnline
              ? `${providerStatus?.configuredCount ?? 0} free AI provider(s) connected`
              : "Preview mode — open Settings to connect a free API key"
          }
          className={cn(
            "cat-focus hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors md:inline-flex",
            isOnline
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/18"
              : "border-amber-300/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/18"
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 rounded-full",
              isOnline ? "bg-emerald-400" : "bg-amber-300"
            )}
          />
          <span>{isOnline ? "Online" : "Ready"}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenSettings("brain")}
          aria-label="Open Settings"
          className="cat-pill cat-focus inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground transition-colors hover:border-amber-300/40 hover:bg-accent"
        >
          <SettingsIcon className="size-4 text-primary" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        <button
          type="button"
          onClick={onOpenMobilePanel}
          aria-label="Open Explore and Chats"
          className="cat-pill cat-focus inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:border-amber-300/40 hover:bg-accent lg:hidden"
        >
          <PanelRightIcon className="size-4 text-primary" />
        </button>
      </div>
    </header>
  )
}
