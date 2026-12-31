"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  CheckIcon,
  ChevronDownIcon,
  CloudIcon,
  CopyIcon,
  CpuIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LanguagesIcon,
  Loader2Icon,
  LogOutIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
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
  type ProviderId,
  type ProviderStatusInfo,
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
  catSounds: boolean
  onCatSoundsChange: (next: boolean) => void
  onTestCatSound: () => void
  status: ProviderStatusResponse | null
  refreshing: boolean
  onRefreshStatus: () => void
  onSignInGoogle: () => void
  onSignOut: () => void
  authLoading: boolean
  authBanner?: { tone: "success" | "error"; text: string } | null
  onKeysChanged: () => Promise<void>
}

function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
    >
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.46H12v4.65h6.46c-.28 1.5-1.12 2.77-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.12A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.25 14.26A7.2 7.2 0 0 1 4.87 12c0-.78.14-1.54.38-2.26V6.62H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.38l4-3.12z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.62l4 3.12c.95-2.85 3.61-4.97 6.75-4.97z"
      />
    </svg>
  )
}

function ProviderKeyCard({
  provider,
  signedIn,
  encryptionEnabled,
  onSignInGoogle,
  onKeysChanged,
}: {
  provider: ProviderStatusInfo
  signedIn: boolean
  encryptionEnabled: boolean
  onSignInGoogle: () => void
  onKeysChanged: () => Promise<void>
}) {
  const [draftKey, setDraftKey] = React.useState("")
  const [showKey, setShowKey] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [removing, setRemoving] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    tone: "success" | "error"
    text: string
  } | null>(null)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = draftKey.trim()
    if (!clean) return

    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetch("/api/keys", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider.id as ProviderId,
          apiKey: clean,
        }),
      })
      const data = (await res.json()) as {
        error?: string
        keyHint?: string
        verified?: boolean
      }
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: data.error || "Could not save this API key.",
        })
        return
      }
      setDraftKey("")
      setShowKey(false)
      setFeedback({
        tone: "success",
        text: data.verified
          ? `Saved & verified (${data.keyHint ?? "encrypted"}).`
          : `Saved (${data.keyHint ?? "encrypted"}) — verification skipped due to network.`,
      })
      await onKeysChanged()
    } catch {
      setFeedback({
        tone: "error",
        text: "Network error while saving key. Please try again.",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async () => {
    setRemoving(true)
    setFeedback(null)
    try {
      const res = await fetch("/api/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: provider.id as ProviderId }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setFeedback({
          tone: "error",
          text: data.error || "Could not remove this API key.",
        })
        return
      }
      setFeedback({
        tone: "success",
        text: provider.hasSharedKey
          ? "Removed your key. Switched back to shared key."
          : "Removed your key.",
      })
      await onKeysChanged()
    } catch {
      setFeedback({
        tone: "error",
        text: "Network error while removing key.",
      })
    } finally {
      setRemoving(false)
    }
  }

  const sourceBadge =
    provider.source === "personal" ? (
      <Badge className="border border-amber-300/40 bg-amber-400/18 text-[10.5px] font-medium text-amber-100">
        Your Key
      </Badge>
    ) : provider.source === "shared" ? (
      <Badge className="border border-emerald-400/35 bg-emerald-400/14 text-[10.5px] font-medium text-emerald-200">
        Shared Key
      </Badge>
    ) : (
      <Badge variant="outline" className="text-[10.5px] font-normal text-muted-foreground">
        Not set
      </Badge>
    )

  return (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#121016]/85 p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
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
            {sourceBadge}
          </div>
          <p className="text-xs leading-snug text-muted-foreground">
            {provider.description}
          </p>
        </div>
        <a
          href={provider.docsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cat-focus inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-amber-300/20 bg-amber-400/[0.06] px-2 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-400/[0.15]"
        >
          <span>Get free key</span>
          <ExternalLinkIcon className="size-3" />
        </a>
      </div>

      {provider.hasPersonalKey && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/20 bg-amber-400/[0.07] px-2.5 py-1.5">
          <span className="font-mono text-[11px] text-amber-100">
            Saved: {provider.personalKeyHint ?? "••••••••"}
          </span>
          <button
            type="button"
            disabled={removing}
            onClick={handleRemove}
            className="cat-focus inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
          >
            {removing ? (
              <Loader2Icon className="size-3 animate-spin" />
            ) : (
              <Trash2Icon className="size-3" />
            )}
            <span>Remove</span>
          </button>
        </div>
      )}

      {!provider.hasPersonalKey && provider.hasSharedKey && (
        <p className="text-[11px] text-emerald-200/85">
          Using app&apos;s shared key right now. Add your own below anytime for private quota.
        </p>
      )}

      {signedIn ? (
        <form onSubmit={handleSave} className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <input
                type={showKey ? "text" : "password"}
                value={draftKey}
                onChange={(e) => {
                  setDraftKey(e.target.value)
                  if (feedback) setFeedback(null)
                }}
                placeholder={
                  provider.id === "gemini"
                    ? "Paste Gemini API key (AIza…)…"
                    : "Paste Groq API key (gsk_…)…"
                }
                aria-label={`${provider.name} API key`}
                autoComplete="off"
                spellCheck={false}
                disabled={!encryptionEnabled || saving}
                className="cat-focus h-8 w-full rounded-xl border border-white/12 bg-black/35 pr-8 pl-2.5 font-mono text-xs text-[#FFF8EB] placeholder:font-sans placeholder:text-muted-foreground/75 focus:border-amber-300/45 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="cat-focus absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-amber-100"
              >
                {showKey ? (
                  <EyeOffIcon className="size-3.5" />
                ) : (
                  <EyeIcon className="size-3.5" />
                )}
              </button>
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={!encryptionEnabled || saving || !draftKey.trim()}
              className="h-8 shrink-0 rounded-xl bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_60%,#F97316_100%)] px-3 text-xs font-semibold text-[#140E07] hover:brightness-110 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2Icon data-icon="inline-start" className="animate-spin" />
                  Saving
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
          {!encryptionEnabled && (
            <p className="text-[11px] text-amber-200/80">
              Server encryption key (APP_ENCRYPTION_KEY) is not configured yet.
            </p>
          )}
        </form>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onSignInGoogle}
          className="h-8 w-full justify-center gap-2 rounded-xl border border-amber-300/20 bg-amber-400/[0.08] text-xs font-medium text-amber-100 hover:bg-amber-400/[0.16]"
        >
          <GoogleLogo className="size-3.5" />
          Add my own key (Google Sign-In)
        </Button>
      )}

      {feedback && (
        <p
          role="status"
          className={cn(
            "text-[11.5px] leading-snug",
            feedback.tone === "success" ? "text-emerald-300" : "text-rose-300"
          )}
        >
          {feedback.text}
        </p>
      )}
    </div>
  )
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
  catSounds,
  onCatSoundsChange,
  onTestCatSound,
  status,
  refreshing,
  onRefreshStatus,
  onSignInGoogle,
  onSignOut,
  authLoading,
  authBanner,
  onKeysChanged,
}: SettingsDialogProps) {
  const [copiedEnv, setCopiedEnv] = React.useState(false)
  const user = status?.user ?? null
  const supabaseEnabled = status?.supabaseEnabled ?? false
  const encryptionEnabled = status?.encryptionEnabled ?? false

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
                {authBanner && (
                  <div
                    role="status"
                    className={cn(
                      "rounded-2xl border px-3.5 py-2.5 text-xs leading-snug",
                      authBanner.tone === "success"
                        ? "border-emerald-400/35 bg-emerald-400/12 text-emerald-100"
                        : "border-rose-400/35 bg-rose-500/12 text-rose-100"
                    )}
                  >
                    {authBanner.text}
                  </div>
                )}

                {/* Google Account Card */}
                {user ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-[linear-gradient(145deg,rgba(255,209,71,0.10)_0%,rgba(249,115,22,0.06)_100%)] p-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name ?? user.email ?? "Google user"}
                          width={38}
                          height={38}
                          referrerPolicy="no-referrer"
                          className="size-[38px] shrink-0 rounded-full object-cover ring-2 ring-amber-300/40"
                        />
                      ) : (
                        <span className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-full bg-amber-400/25 text-sm font-bold text-amber-100">
                          {(user.name || user.email || "U").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[#FFF8EB]">
                            {user.name || "Google Account"}
                          </span>
                          <Badge className="gap-1 border border-emerald-400/30 bg-emerald-400/12 text-[10px] font-medium text-emerald-200">
                            <CloudIcon className="size-3" />
                            Synced across devices
                          </Badge>
                        </div>
                        <span className="truncate text-xs text-muted-foreground">
                          {user.email ?? "Signed in with Google"}
                        </span>
                        <span className="text-[11px] text-amber-100/80">
                          Your keys take priority when added; otherwise Jetpack Cat uses shared keys automatically.
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={authLoading}
                      onClick={onSignOut}
                      className="h-8 shrink-0 gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] text-xs text-foreground hover:bg-white/[0.12]"
                    >
                      <LogOutIcon data-icon="inline-start" className="size-3.5" />
                      Sign out
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-2xl border border-amber-300/22 bg-[linear-gradient(145deg,rgba(255,209,71,0.08)_0%,rgba(249,115,22,0.04)_100%)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="text-xs font-semibold text-[#FFF8EB]">
                        Bring your own free API keys (optional)
                      </span>
                      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                        Chat works right away with shared free keys. Sign in with Google if you&apos;d like to save your own Gemini or Groq keys and sync them across devices.
                      </p>
                      {!supabaseEnabled && (
                        <p className="text-[11px] text-amber-200/85">
                          Cloud sign-in is not configured on this deployment yet.
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      disabled={!supabaseEnabled || authLoading}
                      onClick={onSignInGoogle}
                      className="h-9 shrink-0 gap-2 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#1F1F1F] shadow-sm hover:bg-white/92 disabled:opacity-50"
                    >
                      {authLoading ? (
                        <Loader2Icon className="size-4 animate-spin text-[#1F1F1F]" />
                      ) : (
                        <GoogleLogo />
                      )}
                      <span>Continue with Google</span>
                    </Button>
                  </div>
                )}

                {/* Provider Key Cards */}
                <div className="grid min-w-0 grid-cols-1 gap-2.5">
                  {(status?.providers ?? []).map((provider) => (
                    <ProviderKeyCard
                      key={provider.id}
                      provider={provider}
                      signedIn={Boolean(user)}
                      encryptionEnabled={encryptionEnabled}
                      onSignInGoogle={onSignInGoogle}
                      onKeysChanged={onKeysChanged}
                    />
                  ))}
                </div>

                {/* Collapsible self-hosting .env.local template */}
                <details className="group rounded-2xl border border-white/[0.08] bg-[#0F0D13] px-3 py-2.5">
                  <summary className="cat-focus flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                    <span>Self-hosting? View .env.local template</span>
                    <ChevronDownIcon className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <div className="mt-2.5 flex min-w-0 flex-col gap-2 border-t border-white/[0.07] pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] text-muted-foreground">
                        Paste into <code className="font-mono text-amber-200">.env.local</code> &amp; restart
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
                </details>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pinned Footer — always visible on desktop & mobile */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#121016]/95 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-4 shrink-0 text-emerald-400" />
            <span>Keys are AES-256 encrypted and synced securely to your account.</span>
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
