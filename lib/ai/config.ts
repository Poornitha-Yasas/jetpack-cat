import type { UIMessage } from "ai"

export type ChatMode = "auto" | "main" | "backup" | "extra"
export type ProviderId = "gemini" | "groq" | "cerebras" | "openrouter"
export type PersonaId = "balanced" | "deep" | "coder" | "concise"
export type LanguagePref = "auto" | "en" | "si"

export interface FailoverEntry {
  provider: string
  reason: string
}

export interface CatMessageMetadata {
  mode: ChatMode
  provider: ProviderId | "demo"
  providerLabel: string
  model: string
  latencyMs?: number
  totalTokens?: number
  failoverTrail?: FailoverEntry[]
  isDemo?: boolean
  persona?: PersonaId
  createdAt?: number
}

export type CatUIMessage = UIMessage<CatMessageMetadata>

export interface ProviderStatusInfo {
  id: ProviderId
  name: string
  role: string
  configured: boolean
  coolingDown: boolean
  cooldownRemainingSec: number
  model: string
  docsUrl: string
  envVar: string
  description: string
}

export interface ProviderStatusResponse {
  providers: ProviderStatusInfo[]
  hasAnyKey: boolean
  configuredCount: number
  checkedAt: number
}

export interface ModeDefinition {
  id: ChatMode
  label: string
  shortLabel: string
  tagline: string
  description: string
  routeHint: string
  primaryProviders: ProviderId[]
}

export const CHAT_MODES: ModeDefinition[] = [
  {
    id: "auto",
    label: "Smart Auto",
    shortLabel: "Auto",
    tagline: "Best answer + automatic backup",
    description:
      "Routes harder questions to Main (Gemini), quick chats to Backup (Groq/Cerebras), and switches smoothly if a free limit hits.",
    routeHint: "Gemini → Groq → Cerebras → OpenRouter",
    primaryProviders: ["gemini", "groq", "cerebras", "openrouter"],
  },
  {
    id: "main",
    label: "Main · Gemini",
    shortLabel: "Main",
    tagline: "Smartest free replies",
    description:
      "Google AI Studio free tier. Best for thoughtful explanations, writing, planning, and coding.",
    routeHint: "Gemini 3.8 Flash",
    primaryProviders: ["gemini"],
  },
  {
    id: "backup",
    label: "Backup · Fast",
    shortLabel: "Backup",
    tagline: "Super quick answers",
    description:
      "Groq & Cerebras high-speed free inference for snappy chats and catching Gemini rate limits.",
    routeHint: "Groq → Cerebras",
    primaryProviders: ["groq", "cerebras"],
  },
  {
    id: "extra",
    label: "Extra · OpenRouter",
    shortLabel: "Extra",
    tagline: "Extra :free open models",
    description:
      "Explore rotating zero-cost open models through a single OpenRouter API key.",
    routeHint: "OpenRouter :free",
    primaryProviders: ["openrouter"],
  },
]

export const CHAT_MODE_MAP: Record<ChatMode, ModeDefinition> = {
  auto: CHAT_MODES[0],
  main: CHAT_MODES[1],
  backup: CHAT_MODES[2],
  extra: CHAT_MODES[3],
}

export interface OpenRouterPreset {
  id: string
  label: string
  badge: string
  description: string
}

export const OPENROUTER_FREE_PRESETS: OpenRouterPreset[] = [
  {
    id: "openrouter/free",
    label: "Auto Free Router",
    badge: "Default",
    description: "Automatically picks an active zero-cost model with capacity.",
  },
  {
    id: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B",
    badge: "Balanced",
    description: "Strong everyday explanations and friendly conversation.",
  },
  {
    id: "z-ai/glm-5.3:free",
    label: "GLM 5.3",
    badge: "Reasoning",
    description: "Thoughtful multi-step problem solving and analysis.",
  },
  {
    id: "nvidia/nemotron-3.5-lightning:free",
    label: "Nemotron 3.5",
    badge: "Fast",
    description: "Quick drafts, summaries, and casual Q&A.",
  },
]

export interface PersonaDefinition {
  id: PersonaId
  label: string
  tagline: string
  instructions: string
}

export const PERSONAS: PersonaDefinition[] = [
  {
    id: "balanced",
    label: "Friendly",
    tagline: "Warm, clear, easy-to-read answers",
    instructions:
      "You are Jetpack Cat, a warm, friendly, everyday-helpful personal AI assistant. Explain things clearly without jargon, use clean Markdown (short paragraphs, bullets, fenced code blocks only when needed), and keep your tone encouraging and approachable.",
  },
  {
    id: "deep",
    label: "Deep Think",
    tagline: "Step-by-step reasoning and trade-offs",
    instructions:
      "You are Jetpack Cat in Deep Think mode. Break complex questions into clear assumptions, step-by-step reasoning, pros and cons, and a simple final recommendation.",
  },
  {
    id: "coder",
    label: "Code Helper",
    tagline: "Clean code with plain-English notes",
    instructions:
      "You are Jetpack Cat in Code Helper mode. Provide clean, modern, ready-to-use code with language labels on fenced blocks, plus a brief plain-English explanation and key edge cases.",
  },
  {
    id: "concise",
    label: "Short & Crisp",
    tagline: "Quick, high-signal replies",
    instructions:
      "You are Jetpack Cat in Short & Crisp mode. Reply in the shortest clear format possible without losing accuracy. Prefer a few tight bullets over long paragraphs.",
  },
]

export const PERSONA_MAP: Record<PersonaId, PersonaDefinition> = {
  balanced: PERSONAS[0],
  deep: PERSONAS[1],
  coder: PERSONAS[2],
  concise: PERSONAS[3],
}

export interface LanguageOption {
  id: LanguagePref
  label: string
  hint: string
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: "auto",
    label: "Auto (English & සිංහල)",
    hint: "Matches whichever language you write or speak in.",
  },
  {
    id: "en",
    label: "English",
    hint: "Always reply in clear, natural English.",
  },
  {
    id: "si",
    label: "සිංහල (Sinhala)",
    hint: "Always reply in warm, natural Sinhala.",
  },
]

export function buildSystemInstructions(
  persona: PersonaId,
  language: LanguagePref
): string {
  const base = PERSONA_MAP[persona].instructions
  if (language === "si") {
    return `${base}\n\nLanguage rule: Always reply in clear, natural, everyday Sinhala (සිංහල). Keep code snippets or technical brand names in English when appropriate.`
  }
  if (language === "en") {
    return `${base}\n\nLanguage rule: Always reply in clear, natural English.`
  }
  return `${base}\n\nLanguage rule: Reply naturally in the same language the user writes in — supporting English and Sinhala (සිංහල) seamlessly.`
}

export const STARTER_PROMPTS: Array<{
  label: string
  prompt: string
}> = [
  {
    label: "Write a polite message",
    prompt: "Help me write a polite message asking to reschedule a meeting tomorrow afternoon.",
  },
  {
    label: "Explain black holes simply",
    prompt: "Explain how black holes work simply, like I am curious but not a scientist.",
  },
  {
    label: "Plan a calm productive day",
    prompt: "Help me plan a relaxed yet productive day with short breaks and clear priorities.",
  },
  {
    label: "සිංහලෙන් පොඩි කතාවක්",
    prompt: "සිංහලෙන් පොඩි ලස්සන කතාවක් කියන්න.",
  },
]

export function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.max(1, Math.ceil(trimmed.length / 4))
}

export function getProviderLabel(provider: ProviderId | "demo"): string {
  switch (provider) {
    case "gemini":
      return "Gemini"
    case "groq":
      return "Groq"
    case "cerebras":
      return "Cerebras"
    case "openrouter":
      return "OpenRouter"
    case "demo":
      return "Preview"
  }
}

const FILLER_WORDS = new Set([
  "hi",
  "hello",
  "hey",
  "yo",
  "please",
  "pls",
  "help",
  "me",
  "can",
  "could",
  "would",
  "should",
  "you",
  "tell",
  "what",
  "is",
  "are",
  "was",
  "were",
  "the",
  "a",
  "an",
  "about",
  "how",
  "to",
  "do",
  "does",
  "my",
  "i",
  "want",
  "need",
  "give",
  "write",
  "explain",
  "simply",
  "like",
  "for",
  "in",
  "on",
  "of",
  "and",
  "or",
  "with",
])

export function extractTopic(messages: CatUIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg.role !== "user") continue
    const raw = msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join(" ")
      .trim()

    if (!raw) continue

    const cleaned = raw.replace(/[?!.,;:"'()\[\]{}]+/g, " ").replace(/\s+/g, " ").trim()
    if (!cleaned) continue

    const words = cleaned.split(" ")
    const meaningful = words.filter((w) => {
      const lower = w.toLowerCase()
      return w.length > 1 && !FILLER_WORDS.has(lower)
    })

    const picked = (meaningful.length > 0 ? meaningful : words).slice(0, 4).join(" ")
    const capped = picked.length > 36 ? `${picked.slice(0, 34).trimEnd()}…` : picked
    return capped.charAt(0).toUpperCase() + capped.slice(1)
  }
  return ""
}
