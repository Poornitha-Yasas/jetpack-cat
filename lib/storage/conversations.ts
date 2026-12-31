import {
  type ChatMode,
  type CatUIMessage,
  type LanguagePref,
  type PersonaId,
} from "@/lib/ai/config"

export interface ConversationRecord {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  mode: ChatMode
  persona: PersonaId
  messages: CatUIMessage[]
}

export interface CatPreferences {
  mode: ChatMode
  persona: PersonaId
  language: LanguagePref
  autoFailover: boolean
  showRoutingTrace: boolean
  sleepMode: boolean
  voiceMode: boolean
  catSounds: boolean
}

export const DEFAULT_PREFS: CatPreferences = {
  mode: "auto",
  persona: "balanced",
  language: "auto",
  autoFailover: true,
  showRoutingTrace: false,
  sleepMode: false,
  voiceMode: false,
  catSounds: true,
}

const STORAGE_KEY = "jetpack_cat_threads_v1"
const PREFS_KEY = "jetpack_cat_prefs_v1"
const MAX_CONVERSATIONS = 40
const MAX_MESSAGES_PER_THREAD = 80

export function createConversationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `cat_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export function deriveConversationTitle(messages: CatUIMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user")
  if (!firstUser) return "New chat"
  const raw = firstUser.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  if (!raw) return "New chat"
  return raw.length > 44 ? `${raw.slice(0, 42).trimEnd()}…` : raw
}

export function loadConversations(): ConversationRecord[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is ConversationRecord => {
        if (!item || typeof item !== "object") return false
        const rec = item as Partial<ConversationRecord>
        return (
          typeof rec.id === "string" &&
          typeof rec.title === "string" &&
          Array.isArray(rec.messages)
        )
      })
      .map((item) => ({
        ...item,
        mode:
          item.mode === "main" || item.mode === "backup" || item.mode === "auto"
            ? item.mode
            : "auto",
      }))
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  } catch {
    return []
  }
}

export function saveConversations(conversations: ConversationRecord[]): void {
  if (typeof window === "undefined") return
  try {
    const trimmed = conversations.slice(0, MAX_CONVERSATIONS).map((conv) => ({
      ...conv,
      messages: conv.messages.slice(-MAX_MESSAGES_PER_THREAD),
    }))
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Ignore quota errors
  }
}

export function loadPreferences(): CatPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFS
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<CatPreferences> & { mode?: string }
    const safeMode: ChatMode =
      parsed.mode === "main" || parsed.mode === "backup" || parsed.mode === "auto"
        ? parsed.mode
        : DEFAULT_PREFS.mode
    return {
      mode: safeMode,
      persona: parsed.persona ?? DEFAULT_PREFS.persona,
      language: parsed.language ?? DEFAULT_PREFS.language,
      autoFailover: parsed.autoFailover ?? DEFAULT_PREFS.autoFailover,
      showRoutingTrace: parsed.showRoutingTrace ?? DEFAULT_PREFS.showRoutingTrace,
      sleepMode: parsed.sleepMode ?? DEFAULT_PREFS.sleepMode,
      voiceMode: parsed.voiceMode ?? DEFAULT_PREFS.voiceMode,
      catSounds: parsed.catSounds ?? DEFAULT_PREFS.catSounds,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function savePreferences(prefs: CatPreferences): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore quota errors
  }
}

export function exportConversationMarkdown(conv: ConversationRecord): void {
  const lines: string[] = [
    `# ${conv.title}`,
    "",
    `- **Assistant:** Jetpack Cat`,
    `- **Updated:** ${new Date(conv.updatedAt).toLocaleString()}`,
    "",
    "---",
    "",
  ]

  for (const msg of conv.messages) {
    const roleLabel = msg.role === "user" ? "You" : "Jetpack Cat"
    const text = msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("\n")
    lines.push(`## ${roleLabel}`, "", text, "")
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  const slug = conv.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
  link.href = url
  link.download = `${slug || "jetpack-cat-chat"}.md`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
