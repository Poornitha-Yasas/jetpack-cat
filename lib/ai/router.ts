import { createGoogle } from "@ai-sdk/google"
import { createGroq } from "@ai-sdk/groq"
import type { LanguageModel } from "ai"

import {
  type AuthUserSummary,
  type ChatMode,
  type KeySource,
  type ProviderId,
  type ProviderStatusInfo,
  type ProviderStatusResponse,
} from "@/lib/ai/config"

interface ProviderConfig {
  id: ProviderId
  name: string
  role: string
  envVar: string
  docsUrl: string
  defaultModel: string
  modelEnvVar: string
  description: string
}

const PROVIDER_CONFIGS: Record<ProviderId, ProviderConfig> = {
  gemini: {
    id: "gemini",
    name: "Google AI Studio (Gemini)",
    role: "Main",
    envVar: "GOOGLE_GENERATIVE_AI_API_KEY",
    docsUrl: "https://aistudio.google.com/apikey",
    defaultModel: "gemini-3.5-flash-lite",
    modelEnvVar: "GEMINI_MODEL",
    description:
      "Strongest free-tier quality for reasoning, writing, planning, and coding.",
  },
  groq: {
    id: "groq",
    name: "Groq",
    role: "Backup · Fast",
    envVar: "GROQ_API_KEY",
    docsUrl: "https://console.groq.com/keys",
    defaultModel: "openai/gpt-oss-120b",
    modelEnvVar: "GROQ_MODEL",
    description:
      "Very low-latency LPU inference — fast backup whenever Gemini hits a free limit.",
  },
}

const PROVIDER_ORDER: ProviderId[] = ["gemini", "groq"]
const COOLDOWN_MS = 60_000

const cooldownUntil = new Map<string, number>()

function getCooldownMapKey(id: ProviderId, scope = "server"): string {
  return `${scope}:${id}`
}

function getEnvValue(name: string): string {
  return (process.env[name] ?? "").trim().replace(/^["']|["']$/g, "")
}

export function isProviderConfigured(id: ProviderId): boolean {
  return getEnvValue(PROVIDER_CONFIGS[id].envVar).length > 0
}

export function getSharedProviderKey(id: ProviderId): string {
  return getEnvValue(PROVIDER_CONFIGS[id].envVar)
}

export function getProviderModelId(id: ProviderId): string {
  const config = PROVIDER_CONFIGS[id]
  return getEnvValue(config.modelEnvVar) || config.defaultModel
}

export function markProviderCooldown(
  id: ProviderId,
  scope = "server",
  ms = COOLDOWN_MS
): void {
  cooldownUntil.set(getCooldownMapKey(id, scope), Date.now() + ms)
}

export function clearProviderCooldown(id: ProviderId, scope = "server"): void {
  cooldownUntil.delete(getCooldownMapKey(id, scope))
}

function getCooldownRemainingSec(id: ProviderId, scope = "server"): number {
  const key = getCooldownMapKey(id, scope)
  const until = cooldownUntil.get(key)
  if (!until) return 0
  const remaining = until - Date.now()
  if (remaining <= 0) {
    cooldownUntil.delete(key)
    return 0
  }
  return Math.ceil(remaining / 1000)
}

export interface ProviderStatusOptions {
  userKeys?: Partial<Record<ProviderId, string>>
  userHints?: Partial<Record<ProviderId, string>>
  user?: AuthUserSummary | null
  supabaseEnabled?: boolean
  encryptionEnabled?: boolean
}

export function getProviderStatus(
  options: ProviderStatusOptions = {}
): ProviderStatusResponse {
  const {
    userKeys = {},
    userHints = {},
    user = null,
    supabaseEnabled = false,
    encryptionEnabled = false,
  } = options

  const providers: ProviderStatusInfo[] = PROVIDER_ORDER.map((id) => {
    const config = PROVIDER_CONFIGS[id]
    const hasPersonalKey = Boolean(userKeys[id]?.trim())
    const hasSharedKey = isProviderConfigured(id)
    const source: KeySource = hasPersonalKey
      ? "personal"
      : hasSharedKey
        ? "shared"
        : "none"
    const cooldownScope =
      hasPersonalKey && user?.id ? `user:${user.id}` : "server"
    const cooldownRemainingSec = getCooldownRemainingSec(id, cooldownScope)

    return {
      id: config.id,
      name: config.name,
      role: config.role,
      configured: hasPersonalKey || hasSharedKey,
      source,
      hasPersonalKey,
      hasSharedKey,
      personalKeyHint: hasPersonalKey ? userHints[id] : undefined,
      coolingDown: cooldownRemainingSec > 0,
      cooldownRemainingSec,
      model: getProviderModelId(id),
      docsUrl: config.docsUrl,
      envVar: config.envVar,
      description: config.description,
    }
  })

  const configuredCount = providers.filter((p) => p.configured).length

  return {
    providers,
    hasAnyKey: configuredCount > 0,
    configuredCount,
    supabaseEnabled,
    encryptionEnabled,
    user,
    checkedAt: Date.now(),
  }
}

export interface RouteCandidate {
  provider: ProviderId
  modelId: string
  providerLabel: string
  apiKey: string
  keySource: "personal" | "shared"
  cooldownScope: string
}

function looksLikeQuickPrompt(text: string): boolean {
  const clean = text.trim()
  if (!clean || clean.length > 110) return false
  const complexSignals =
    /```|code|typescript|javascript|python|refactor|architect|design|debug|compare|explain in detail|step by step|essay/i
  return !complexSignals.test(clean)
}

export function buildCandidateChain(options: {
  mode: ChatMode
  lastUserText: string
  autoFailover: boolean
  userKeys?: Partial<Record<ProviderId, string>>
  userId?: string | null
}): RouteCandidate[] {
  const { mode, lastUserText, autoFailover, userKeys = {}, userId } = options

  let preferredOrder: ProviderId[]
  switch (mode) {
    case "auto": {
      const quick = looksLikeQuickPrompt(lastUserText)
      preferredOrder = quick ? ["groq", "gemini"] : ["gemini", "groq"]
      break
    }
    case "main":
      preferredOrder = autoFailover ? ["gemini", "groq"] : ["gemini"]
      break
    case "backup":
      preferredOrder = autoFailover ? ["groq", "gemini"] : ["groq"]
      break
  }

  const resolved: RouteCandidate[] = []
  for (const provider of preferredOrder) {
    const personalKey = userKeys[provider]?.trim()
    const sharedKey = getSharedProviderKey(provider)

    if (personalKey) {
      resolved.push({
        provider,
        modelId: getProviderModelId(provider),
        providerLabel: PROVIDER_CONFIGS[provider].name,
        apiKey: personalKey,
        keySource: "personal",
        cooldownScope: userId ? `user:${userId}` : "server",
      })
    } else if (sharedKey) {
      resolved.push({
        provider,
        modelId: getProviderModelId(provider),
        providerLabel: PROVIDER_CONFIGS[provider].name,
        apiKey: sharedKey,
        keySource: "shared",
        cooldownScope: "server",
      })
    }
  }

  const active: RouteCandidate[] = []
  const cooled: RouteCandidate[] = []
  for (const candidate of resolved) {
    if (getCooldownRemainingSec(candidate.provider, candidate.cooldownScope) > 0) {
      cooled.push(candidate)
    } else {
      active.push(candidate)
    }
  }

  return [...active, ...cooled]
}

export function createModelInstance(
  provider: ProviderId,
  modelId: string,
  apiKeyOverride?: string
): LanguageModel {
  switch (provider) {
    case "gemini": {
      const client = createGoogle({
        apiKey: apiKeyOverride || getEnvValue("GOOGLE_GENERATIVE_AI_API_KEY"),
      })
      return client(modelId)
    }
    case "groq": {
      const client = createGroq({
        apiKey: apiKeyOverride || getEnvValue("GROQ_API_KEY"),
      })
      return client(modelId)
    }
  }
}

export function classifyProviderError(error: unknown): {
  reason: string
  isRateLimit: boolean
} {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Provider request failed"

  const lower = raw.toLowerCase()
  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("too many requests")
  ) {
    return { reason: "Rate limit / quota reached", isRateLimit: true }
  }
  if (
    lower.includes("401") ||
    lower.includes("unauthorized") ||
    lower.includes("api key")
  ) {
    return { reason: "Invalid or missing API key", isRateLimit: false }
  }
  if (
    lower.includes("404") ||
    lower.includes("not found") ||
    lower.includes("deprecat")
  ) {
    return { reason: "Model unavailable or retired", isRateLimit: false }
  }
  if (
    lower.includes("timeout") ||
    lower.includes("etimedout") ||
    lower.includes("network")
  ) {
    return { reason: "Network timeout", isRateLimit: false }
  }

  const trimmed = raw.length > 90 ? `${raw.slice(0, 87)}...` : raw
  return { reason: trimmed, isRateLimit: false }
}
