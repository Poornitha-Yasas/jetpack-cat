"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  CheckIcon,
  CopyIcon,
  CpuIcon,
  ExternalLinkIcon,
  KeyRoundIcon,
  LanguagesIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Volume2Icon,
  ZapIcon,
} from "lucide-react"

import {
  CHAT_MODES,
  LANGUAGE_OPTIONS,
  PERSONAS,
  type ChatMode,
  type LanguagePref,
  type PersonaId,
  type ProviderStatusResponse,
} from "@/lib/ai/config"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export type SettingsTab = "brain" | "style" | "keys"

const ENV_TEMPLATE = `# Main — Google AI Studio (Gemini Free Tier)
GOOGLE_GENERATIVE_AI_API_KEY=

# Backup (Fast) — Groq (Free Tier)
GROQ_API_KEY=`

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  mode: ChatMode
  onModeChange: (mode: ChatMode) => void
  autoFailover: boolean
  onAutoFailoverChange: (next: boolean) => void
  showRoutingTrace: boolean
  onShowRoutingTraceChange: (next: boolean) => void
  persona: PersonaId
  onPersonaChange: (persona: PersonaId) => void
  language: LanguagePref
  onLanguageChange: (language: LanguagePref) => void
  voiceMode: boolean
  onVoiceModeChange: (next: boolean) => void
  catSounds: boolean
  onCatSoundsChange: (next: boolean) => void
  onTestCatSound: () => void
  status: ProviderStatusResponse | null
  refreshing: boolean
  onRefreshStatus: () => void
}

function ModeGlyph({ mode }: { mode: ChatMode }) {
  switch (mode) {
    case "auto":
      return <SparklesIcon className="size-4 text-primary" />
    case "main":
      return <CpuIcon className="size-4 text-amber-200" />
    case "backup":
      return <ZapIcon className="size-4 text-yellow-300" />
  }
}

function AnimatedSwitch({
  checked,
  onToggle,
  ariaLabel,
}: {
  checked: boolean
  onToggle: () => void
  ariaLabel?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={cn(
        "cat-focus inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors",
        checked ? "justify-end bg-primary" : "justify-start bg-zinc-700"
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className="size-5 rounded-full bg-white shadow"
      />
    </button>
  )
}

export function SettingsDialog({
  open,
  onOpenChange,
  tab,
  onTabChange,
  mode,
  onModeChange,
  autoFailover,
  onAutoFailoverChange,
  showRoutingTrace,
  onShowRoutingTraceChange,
  persona,
  onPersonaChange,
  language,
  onLanguageChange,
  voiceMode,
  onVoiceModeChange,
  catSounds,
  onCatSoundsChange,
  onTestCatSound,
  status,
  refreshing,
  onRefreshStatus,
}: SettingsDialogProps) {
  const [copiedEnv, setCopiedEnv] = React.useState(false)

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(ENV_TEMPLATE)
      setCopiedEnv(true)
      setTimeout(() => setCopiedEnv(false), 2000)
    } catch {
      // Clipboard blocked
    }
  }

  const tabs: Array<{
    id: SettingsTab
    label: string
    icon: React.ComponentType<{ className?: string }>
  }> = [
    { id: "brain", label: "AI Brain", icon: SparklesIcon },
    { id: "style", label: "Style & Language", icon: LanguagesIcon },
    { id: "keys", label: "Free API Keys", icon: KeyRoundIcon },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="cat-glass flex max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-none flex-col gap-0 overflow-hidden border-amber-200/18 p-0 sm:w-full sm:max-w-2xl">
        {/* Pinned Header */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-white/[0.08] px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
          <DialogHeader className="min-w-0 gap-1 pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="font-heading text-lg font-semibold tracking-tight text-[#FFF8EB]">
                Jetpack Cat Settings
              </DialogTitle>
              <Badge
                variant="secondary"
                className="border border-amber-300/25 bg-amber-400/12 font-mono text-[11px] text-amber-200 tabular-nums"
              >
                {status ? `${status.configuredCount}/2 Keys Live` : "Checking…"}
              </Badge>
            </div>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              All advanced controls stay neatly tucked here so chat stays effortless.
            </DialogDescription>
          </DialogHeader>

          <div
            role="tablist"
            aria-label="Settings sections"
            className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-black/25 p-1"
          >
            {tabs.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "cat-focus relative flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors",
                    active
                      ? "text-amber-100"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="cat-settings-tab"
                      transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-lg bg-amber-400/20 ring-1 ring-inset ring-amber-300/35"
                    />
                  )}
                  <Icon className="relative z-10 size-3.5 shrink-0" />
                  <span className="relative z-10 truncate">{item.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="cat-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <AnimatePresence mode="wait" initial={false}>
            {tab === "brain" && (
              <motion.div
                key="tab-brain"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 0.8, 0.2, 1] }}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
                    Choose AI Mode (Gemini &amp; Groq)
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {CHAT_MODES.map((item) => {
                      const active = item.id === mode
                      const live =
                        item.id === "auto"
                          ? Boolean(status?.hasAnyKey)
                          : (status?.providers.some(
                              (p) =>
                                item.primaryProviders.includes(p.id) &&
                                p.configured
                            ) ?? false)

                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          transition={{ type: "spring", stiffness: 460, damping: 28 }}
                          onClick={() => onModeChange(item.id)}
                          className={cn(
                            "cat-focus flex cursor-pointer flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition-colors",
                            active
                              ? "border-amber-300/55 bg-amber-400/14"
                              : "border-white/[0.08] bg-[#121016]/80 hover:border-amber-300/30 hover:bg-[#1B1821]"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#FFF8EB]">
                              <ModeGlyph mode={item.id} />
                              {item.label}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[10px] uppercase",
                                live ? "text-emerald-300" : "text-muted-foreground"
                              )}
                            >
                              {live ? "Live" : "Preview"}
                            </span>
                          </div>
                          <p className="text-xs leading-snug text-muted-foreground">
                            {item.description}
                          </p>
                          <span
                            translate="no"
                            className="font-mono text-[10.5px] text-amber-200/80"
                          >
                            {item.routeHint}
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121016]/80 px-3.5 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold text-foreground">
                        Automatic backup (Auto-failover)
                      </span>
                      <span className="text-[11.5px] text-muted-foreground">
                        If one provider hits a limit, switch seamlessly between Gemini and Groq.
                      </span>
                    </div>
                    <AnimatedSwitch
                      checked={autoFailover}
                      ariaLabel="Toggle automatic backup"
                      onToggle={() => onAutoFailoverChange(!autoFailover)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121016]/80 px-3.5 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold text-foreground">
                        Show model details in chat
                      </span>
                      <span className="text-[11.5px] text-muted-foreground">
                        Off by default to keep chat clean. Turn on to see which model replied and its speed.
                      </span>
                    </div>
                    <AnimatedSwitch
                      checked={showRoutingTrace}
                      ariaLabel="Toggle model details in chat"
                      onToggle={() => onShowRoutingTraceChange(!showRoutingTrace)}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {tab === "style" && (
              <motion.div
                key="tab-style"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 0.8, 0.2, 1] }}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
                    Language (English &amp; සිංහල)
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {LANGUAGE_OPTIONS.map((opt) => {
                      const active = language === opt.id
                      return (
                        <motion.button
                          key={opt.id}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onLanguageChange(opt.id)}
                          className={cn(
                            "cat-focus flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 text-left transition-colors",
                            active
                              ? "border-amber-300/55 bg-amber-400/15"
                              : "border-white/[0.08] bg-[#121016]/80 hover:border-amber-300/30"
                          )}
                        >
                          <span className="text-xs font-semibold text-[#FFF8EB]">
                            {opt.label}
                          </span>
                          <span className="text-[11px] leading-snug text-muted-foreground">
                            {opt.hint}
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
                    Reply Style
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {PERSONAS.map((item) => {
                      const active = persona === item.id
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onPersonaChange(item.id)}
                          className={cn(
                            "cat-focus flex cursor-pointer flex-col gap-0.5 rounded-2xl border p-3 text-left transition-colors",
                            active
                              ? "border-amber-300/55 bg-amber-400/15"
                              : "border-white/[0.08] bg-[#121016]/80 hover:border-amber-300/30"
                          )}
                        >
                          <span className="text-sm font-semibold text-[#FFF8EB]">
                            {item.label}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.tagline}
                          </span>
                        </motion.button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121016]/80 px-3.5 py-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold text-foreground">
                        Auto-read replies aloud (Voice Mode)
                      </span>
                      <span className="text-[11.5px] text-muted-foreground">
                        Uses your browser&apos;s built-in voice (English &amp; Sinhala when available).
                      </span>
                    </div>
                    <AnimatedSwitch
                      checked={voiceMode}
                      ariaLabel="Toggle auto-read voice mode"
                      onToggle={() => onVoiceModeChange(!voiceMode)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121016]/80 px-3.5 py-3">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-xs font-semibold text-foreground">
                        Cat voice line (Meow)
                      </span>
                      <span className="text-[11.5px] text-muted-foreground">
                        Play Jetpack Cat&apos;s meow only when you tap or pet the cat.
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={onTestCatSound}
                        className="h-7 gap-1 rounded-full border border-amber-300/25 bg-amber-400/12 px-2.5 text-xs text-amber-100 hover:bg-amber-400/20"
                      >
                        <Volume2Icon data-icon="inline-start" />
                        Test
                      </Button>
                      <AnimatedSwitch
                        checked={catSounds}
                        ariaLabel="Toggle cat voice line"
                        onToggle={() => onCatSoundsChange(!catSounds)}
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {tab === "keys" && (
              <motion.div
                key="tab-keys"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 0.8, 0.2, 1] }}
                className="flex min-w-0 flex-col gap-3"
              >
                <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(status?.providers ?? []).map((provider) => (
                    <div
                      key={provider.id}
                      className="flex min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-white/[0.08] bg-[#121016]/85 p-3"
                    >
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              provider.configured
                                ? provider.coolingDown
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                                : "bg-zinc-600"
                            )}
                          />
                          <span className="text-[13px] font-semibold text-[#FFF8EB]">
                            {provider.name}
                          </span>
                          <Badge variant="outline" className="text-[10.5px] font-normal">
                            {provider.role}
                          </Badge>
                        </div>
                        <p className="text-xs leading-snug text-muted-foreground">
                          {provider.description}
                        </p>
                        <span
                          translate="no"
                          className="w-fit max-w-full rounded bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10.5px] break-all text-amber-100"
                        >
                          {provider.envVar}
                        </span>
                      </div>

                      <a
                        href={provider.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cat-focus inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/20 bg-amber-400/[0.07] px-3 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/[0.15]"
                      >
                        {provider.configured ? "Connected" : "Get Free Key"}
                        <ExternalLinkIcon className="size-3.5" />
                      </a>
                    </div>
                  ))}
                </div>

                <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/[0.08] bg-[#0F0D13] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Paste into .env.local &amp; restart
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCopyEnv}
                      className="h-7 gap-1.5 px-2 text-xs text-amber-200 hover:text-white"
                    >
                      {copiedEnv ? (
                        <>
                          <CheckIcon data-icon="inline-start" className="text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon data-icon="inline-start" />
                          Copy template
                        </>
                      )}
                    </Button>
                  </div>
                  <pre
                    translate="no"
                    className="cat-scroll max-w-full overflow-x-auto rounded-lg border border-white/[0.08] bg-black/30 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre text-amber-50/90"
                  >
                    {ENV_TEMPLATE}
                  </pre>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pinned Footer — always visible on desktop & mobile */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#121016]/95 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-4 shrink-0 text-emerald-400" />
            <span>Keys stay strictly on your server.</span>
          </div>
          <div className="flex items-center gap-2">
            {tab === "keys" && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onRefreshStatus}
                disabled={refreshing}
                className="gap-1.5 rounded-xl border border-amber-300/20 bg-amber-400/12 text-amber-100 hover:bg-amber-400/20"
              >
                <RefreshCwIcon
                  data-icon="inline-start"
                  className={cn(refreshing && "animate-spin")}
                />
                {refreshing ? "Checking…" : "Re-check Status"}
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => onOpenChange(false)}
              className="rounded-xl bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_60%,#F97316_100%)] px-4 font-semibold text-[#140E07] hover:brightness-110"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
