"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai/ui"
import { MotionConfig } from "motion/react"
import { AlertCircleIcon, RotateCcwIcon } from "lucide-react"

import {
  extractTopic,
  type CatUIMessage,
  type ChatMode,
  type LanguagePref,
  type PersonaId,
  type ProviderStatusResponse,
} from "@/lib/ai/config"
import {
  DEFAULT_PREFS,
  createConversationId,
  deriveConversationTitle,
  exportConversationMarkdown,
  loadConversations,
  loadPreferences,
  saveConversations,
  savePreferences,
  type CatPreferences,
  type ConversationRecord,
} from "@/lib/storage/conversations"
import { playCatMeow } from "@/lib/sound/cat-voice"
import { CatComposer } from "@/components/cat/cat-composer"
import { CatHeader } from "@/components/cat/cat-header"
import { CatMessages } from "@/components/cat/cat-messages"
import { CompanionPanel } from "@/components/cat/companion-panel"
import {
  SettingsDialog,
  type SettingsTab,
} from "@/components/cat/settings-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

function getMessageText(message: CatUIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " code snippet ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_>~|]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
}

interface CatChatSessionProps {
  sessionId: string
  initialMessages: CatUIMessage[]
  prefs: CatPreferences
  catMeowing: boolean
  onPetCat: (source?: "pet" | "chat") => void
  onUpdatePrefs: (patch: Partial<CatPreferences>) => void
  onSyncMessages: (threadId: string, messages: CatUIMessage[]) => void
  onTopicChange: (topic: string) => void
  onBusyChange: (busy: boolean) => void
}

function CatChatSession({
  sessionId,
  initialMessages,
  prefs,
  catMeowing,
  onPetCat,
  onUpdatePrefs,
  onSyncMessages,
  onTopicChange,
  onBusyChange,
}: CatChatSessionProps) {
  const [input, setInput] = React.useState("")
  const [speakingId, setSpeakingId] = React.useState<string | null>(null)
  const lastSpokenRef = React.useRef<string | null>(null)

  const requestConfigRef = React.useRef({
    mode: prefs.mode,
    persona: prefs.persona,
    language: prefs.language,
    openrouterModel: prefs.openrouterModel,
    autoFailover: prefs.autoFailover,
  })
  requestConfigRef.current = {
    mode: prefs.mode,
    persona: prefs.persona,
    language: prefs.language,
    openrouterModel: prefs.openrouterModel,
    autoFailover: prefs.autoFailover,
  }

  const transport = React.useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({
          mode: requestConfigRef.current.mode,
          persona: requestConfigRef.current.persona,
          language: requestConfigRef.current.language,
          openrouterModel: requestConfigRef.current.openrouterModel,
          autoFailover: requestConfigRef.current.autoFailover,
        }),
      }),
    []
  )

  const {
    messages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
  } = useChat<CatUIMessage>({
    id: sessionId,
    messages: initialMessages,
    transport,
  })

  const stopSpeaking = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
    }
    setSpeakingId(null)
  }, [])

  const speakText = React.useCallback(
    (id: string, rawText: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return
      window.speechSynthesis.cancel()
      const clean = stripMarkdownForSpeech(rawText)
      if (!clean) return
      const utterance = new SpeechSynthesisUtterance(clean)
      const isSinhala = /[\u0D80-\u0DFF]/.test(clean)
      utterance.lang = isSinhala ? "si-LK" : "en-US"
      utterance.rate = 1.0
      utterance.onend = () => setSpeakingId(null)
      utterance.onerror = () => setSpeakingId(null)
      setSpeakingId(id)
      window.speechSynthesis.speak(utterance)
    },
    []
  )

  React.useEffect(() => {
    onBusyChange(status === "submitted" || status === "streaming" || speakingId !== null)
  }, [status, speakingId, onBusyChange])

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  // Keep conversation saved cleanly under isolated sessionId
  React.useEffect(() => {
    if (messages.length === 0 || messages === initialMessages) return
    onSyncMessages(sessionId, messages)
  }, [messages, initialMessages, sessionId, onSyncMessages])

  // Keep right-hand "What We Talked About" topic in sync
  React.useEffect(() => {
    onTopicChange(extractTopic(messages))
  }, [messages, onTopicChange])

  // Auto-read newly completed assistant replies when Voice Mode is ON
  React.useEffect(() => {
    if (!prefs.voiceMode || status !== "ready") return
    const last = messages[messages.length - 1]
    if (!last || last.role !== "assistant") return
    if (lastSpokenRef.current === last.id) return
    const text = getMessageText(last)
    if (!text) return
    lastSpokenRef.current = last.id
    speakText(last.id, text)
  }, [prefs.voiceMode, status, messages, speakText])

  // Cancel speech immediately if Voice Mode is toggled off
  React.useEffect(() => {
    if (!prefs.voiceMode) {
      stopSpeaking()
    }
  }, [prefs.voiceMode, stopSpeaking])

  // Esc stops streaming
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        (status === "streaming" || status === "submitted")
      ) {
        stop()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [status, stop])

  const handleSend = React.useCallback(() => {
    const text = input.trim()
    if (!text) return
    stopSpeaking()
    clearError()
    setInput("")
    onPetCat("chat")
    void sendMessage({ text })
  }, [input, stopSpeaking, clearError, onPetCat, sendMessage])

  const handleStarter = React.useCallback(
    (prompt: string) => {
      stopSpeaking()
      clearError()
      onPetCat("chat")
      void sendMessage({ text: prompt })
    },
    [stopSpeaking, clearError, onPetCat, sendMessage]
  )

  const handleRegenerate = React.useCallback(
    (assistantMessageId: string) => {
      stopSpeaking()
      clearError()
      lastSpokenRef.current = null
      void regenerate({ messageId: assistantMessageId })
    },
    [stopSpeaking, clearError, regenerate]
  )

  return (
    <section className="cat-glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl">
      <CatMessages
        messages={messages}
        status={status}
        showRoutingTrace={prefs.showRoutingTrace}
        catMeowing={catMeowing}
        onPetCat={() => onPetCat("pet")}
        speakingId={speakingId}
        onSpeak={speakText}
        onStopSpeaking={stopSpeaking}
        onRegenerate={handleRegenerate}
        onSelectStarter={handleStarter}
      />

      {error && (
        <div className="shrink-0 px-3 pb-2 sm:px-4">
          <Alert
            variant="destructive"
            className="flex items-center justify-between gap-2 rounded-2xl border-destructive/35 bg-destructive/12 py-2"
          >
            <div className="flex items-center gap-2 text-xs">
              <AlertCircleIcon className="size-4 shrink-0" />
              <AlertDescription className="text-xs text-rose-100">
                {error.message ||
                  "Could not send message. Please check your connection or Settings."}
              </AlertDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearError()
                void regenerate()
              }}
              className="h-7 shrink-0 gap-1 px-2 text-xs text-rose-100 hover:bg-destructive/20"
            >
              <RotateCcwIcon data-icon="inline-start" />
              Retry
            </Button>
          </Alert>
        </div>
      )}

      <CatComposer
        value={input}
        onChange={setInput}
        onSubmit={handleSend}
        onStop={stop}
        status={status}
        sleepMode={prefs.sleepMode}
        onToggleSleepMode={() => onUpdatePrefs({ sleepMode: !prefs.sleepMode })}
        voiceMode={prefs.voiceMode}
        onToggleVoiceMode={() => onUpdatePrefs({ voiceMode: !prefs.voiceMode })}
        language={prefs.language}
      />
    </section>
  )
}

export function JetpackCatWorkspace() {
  const [hydrated, setHydrated] = React.useState(false)
  const [conversations, setConversations] = React.useState<ConversationRecord[]>([])
  const [activeId, setActiveId] = React.useState("cat-init")
  const [activeInitialMessages, setActiveInitialMessages] = React.useState<
    CatUIMessage[]
  >([])
  const [prefs, setPrefs] = React.useState<CatPreferences>(DEFAULT_PREFS)
  const [topic, setTopic] = React.useState("")
  const [isBusy, setIsBusy] = React.useState(false)
  const [catMeowing, setCatMeowing] = React.useState(false)
  const meowTimerRef = React.useRef<number | null>(null)
  const [mobilePanelOpen, setMobilePanelOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [settingsTab, setSettingsTab] = React.useState<SettingsTab>("brain")
  const [providerStatus, setProviderStatus] =
    React.useState<ProviderStatusResponse | null>(null)
  const [refreshingProviders, setRefreshingProviders] = React.useState(false)

  const latestPrefsRef = React.useRef(prefs)
  latestPrefsRef.current = prefs

  const fetchProviderStatus = React.useCallback(async () => {
    setRefreshingProviders(true)
    try {
      const res = await fetch("/api/providers", { cache: "no-store" })
      if (!res.ok) return
      const data = (await res.json()) as ProviderStatusResponse
      setProviderStatus(data)
    } catch {
      // Ignore temporary hiccup
    } finally {
      setRefreshingProviders(false)
    }
  }, [])

  const handlePetCat = React.useCallback((source: "pet" | "chat" = "pet") => {
    if (
      source === "chat" &&
      (!latestPrefsRef.current.catSounds || latestPrefsRef.current.sleepMode)
    ) {
      return
    }
    if (meowTimerRef.current !== null) {
      window.clearTimeout(meowTimerRef.current)
    }
    setCatMeowing(true)
    playCatMeow({ volume: source === "pet" ? 0.78 : 0.45 })
    meowTimerRef.current = window.setTimeout(() => {
      setCatMeowing(false)
      meowTimerRef.current = null
    }, 1800)
  }, [])

  React.useEffect(() => {
    return () => {
      if (meowTimerRef.current !== null) {
        window.clearTimeout(meowTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    setConversations(loadConversations())
    setPrefs(loadPreferences())
    setActiveId(createConversationId())
    setActiveInitialMessages([])
    setHydrated(true)
    void fetchProviderStatus()
  }, [fetchProviderStatus])

  const updatePrefs = React.useCallback((patch: Partial<CatPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      savePreferences(next)
      return next
    })
  }, [])

  const handleSyncMessages = React.useCallback(
    (threadId: string, nextMessages: CatUIMessage[]) => {
      if (!hydrated || nextMessages.length === 0) return

      setConversations((prev) => {
        const now = Date.now()
        const existing = prev.find((c) => c.id === threadId)
        const title =
          existing && existing.title !== "New chat"
            ? existing.title
            : deriveConversationTitle(nextMessages)

        const record: ConversationRecord = {
          id: threadId,
          title,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          mode: latestPrefsRef.current.mode,
          persona: latestPrefsRef.current.persona,
          messages: nextMessages,
        }

        const next = [record, ...prev.filter((c) => c.id !== threadId)]
        saveConversations(next)
        return next
      })
    },
    [hydrated]
  )

  const handleNewChat = React.useCallback(() => {
    setActiveInitialMessages([])
    setTopic("")
    setActiveId(createConversationId())
  }, [])

  const handleSelectConversation = React.useCallback(
    (id: string) => {
      if (id === activeId) return
      const target = conversations.find((c) => c.id === id)
      if (!target) return
      setActiveInitialMessages(target.messages)
      setTopic(extractTopic(target.messages))
      setActiveId(target.id)
    },
    [activeId, conversations]
  )

  const handleRenameConversation = React.useCallback(
    (id: string, title: string) => {
      setConversations((prev) => {
        const next = prev.map((c) =>
          c.id === id ? { ...c, title, updatedAt: Date.now() } : c
        )
        saveConversations(next)
        return next
      })
    },
    []
  )

  const handleDeleteConversation = React.useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id)
        saveConversations(next)
        return next
      })
      if (id === activeId) {
        setActiveInitialMessages([])
        setTopic("")
        setActiveId(createConversationId())
      }
    },
    [activeId]
  )

  const openSettings = React.useCallback((nextTab: SettingsTab = "brain") => {
    setSettingsTab(nextTab)
    setSettingsOpen(true)
  }, [])

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        handleNewChat()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleNewChat])

  // Apply Sleep Mode attribute onto <html> so background & scrollbars dim smoothly
  React.useEffect(() => {
    document.documentElement.dataset.sleep = prefs.sleepMode ? "true" : "false"
  }, [prefs.sleepMode])

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-sleep={prefs.sleepMode ? "true" : "false"}
        className="flex h-dvh w-full flex-col overflow-hidden"
      >
        <CatHeader
          providerStatus={providerStatus}
          active={isBusy || catMeowing}
          onPetCat={() => handlePetCat("pet")}
          onOpenSettings={openSettings}
          onOpenMobilePanel={() => setMobilePanelOpen(true)}
          onNewChat={handleNewChat}
        />

        <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 gap-3.5 px-3 pb-3 sm:gap-4 sm:px-5 sm:pb-5">
          <CatChatSession
            key={activeId}
            sessionId={activeId}
            initialMessages={activeInitialMessages}
            prefs={prefs}
            catMeowing={catMeowing}
            onPetCat={handlePetCat}
            onUpdatePrefs={updatePrefs}
            onSyncMessages={handleSyncMessages}
            onTopicChange={setTopic}
            onBusyChange={setIsBusy}
          />

          <CompanionPanel
            topic={topic}
            activeMode={prefs.mode}
            providerStatus={providerStatus}
            conversations={conversations}
            activeId={activeId}
            onSelectConversation={handleSelectConversation}
            onNewChat={handleNewChat}
            onRenameConversation={handleRenameConversation}
            onDeleteConversation={handleDeleteConversation}
            onExportConversation={exportConversationMarkdown}
            onOpenSettings={openSettings}
            mobileOpen={mobilePanelOpen}
            onCloseMobile={() => setMobilePanelOpen(false)}
          />
        </main>

        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          tab={settingsTab}
          onTabChange={setSettingsTab}
          mode={prefs.mode}
          onModeChange={(next: ChatMode) => updatePrefs({ mode: next })}
          openrouterModel={prefs.openrouterModel}
          onOpenrouterModelChange={(next: string) =>
            updatePrefs({ openrouterModel: next })
          }
          autoFailover={prefs.autoFailover}
          onAutoFailoverChange={(next: boolean) =>
            updatePrefs({ autoFailover: next })
          }
          showRoutingTrace={prefs.showRoutingTrace}
          onShowRoutingTraceChange={(next: boolean) =>
            updatePrefs({ showRoutingTrace: next })
          }
          persona={prefs.persona}
          onPersonaChange={(next: PersonaId) => updatePrefs({ persona: next })}
          language={prefs.language}
          onLanguageChange={(next: LanguagePref) =>
            updatePrefs({ language: next })
          }
          voiceMode={prefs.voiceMode}
          onVoiceModeChange={(next: boolean) => updatePrefs({ voiceMode: next })}
          catSounds={prefs.catSounds}
          onCatSoundsChange={(next: boolean) => updatePrefs({ catSounds: next })}
          onTestCatSound={() => handlePetCat("pet")}
          status={providerStatus}
          refreshing={refreshingProviders}
          onRefreshStatus={() => void fetchProviderStatus()}
        />
      </div>
    </MotionConfig>
  )
}
