import { createCerebras } from "@ai-sdk/cerebras"
import { createGoogle } from "@ai-sdk/google"
import { createGroq } from "@ai-sdk/groq"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import type { LanguageModel } from "ai"

import {
  type ChatMode,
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
    defaultModel: "gemini-3.8-flash",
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
      "Very low-latency LPU inference — ideal as the fast fallback when Gemini rate-limits.",
  },
  cerebras: {
    id: "cerebras",
    name: "Cerebras",
    role: "Backup · Ultra-Fast",
    envVar: "CEREBRAS_API_KEY",
    docsUrl: "https://cloud.cerebras.ai",
    defaultModel: "gpt-oss-120b",
    modelEnvVar: "CEREBRAS_MODEL",
    description:
      "Wafer-scale high-throughput backup provider with generous free developer limits.",
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    role: "Extra · :free Fleet",
    envVar: "OPENROUTER_API_KEY",
    docsUrl: "https://openrouter.ai/keys",
    defaultModel: "openrouter/free",
    modelEnvVar: "OPENROUTER_MODEL",
    description:
      "One API key unlocking rotating zero-cost open models tagged :free.",
  },
}

const PROVIDER_ORDER: ProviderId[] = ["gemini", "groq", "cerebras", "openrouter"]
const COOLDOWN_MS = 60_000

const cooldownUntil = new Map<ProviderId, number>()

function getEnvValue(name: string): string {
  return process.env[name]?.trim() ?? ""
}

export function isProviderConfigured(id: ProviderId): boolean {
  return getEnvValue(PROVIDER_CONFIGS[id].envVar).length > 0
}

export function getProviderModelId(
  id: ProviderId,
  overrideModel?: string
): string {
  if (id === "openrouter" && overrideModel && overrideModel.trim().length > 0) {
    return overrideModel.trim()
  }
  const config = PROVIDER_CONFIGS[id]
  return getEnvValue(config.modelEnvVar) || config.defaultModel
}

export function markProviderCooldown(id: ProviderId, ms = COOLDOWN_MS): void {
  cooldownUntil.set(id, Date.now() + ms)
}

export function clearProviderCooldown(id: ProviderId): void {
  cooldownUntil.delete(id)
}

function getCooldownRemainingSec(id: ProviderId): number {
  const until = cooldownUntil.get(id)
  if (!until) return 0
  const remaining = until - Date.now()
  if (remaining <= 0) {
    cooldownUntil.delete(id)
    return 0
  }
  return Math.ceil(remaining / 1000)
}

export function getProviderStatus(): ProviderStatusResponse {
  const providers: ProviderStatusInfo[] = PROVIDER_ORDER.map((id) => {
    const config = PROVIDER_CONFIGS[id]
    const cooldownRemainingSec = getCooldownRemainingSec(id)
    return {
      id: config.id,
      name: config.name,
      role: config.role,
      configured: isProviderConfigured(id),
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
    checkedAt: Date.now(),
  }
}

export interface RouteCandidate {
  provider: ProviderId
  modelId: string
  providerLabel: string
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
  openrouterModel?: string
  autoFailover: boolean
}): RouteCandidate[] {
  const { mode, lastUserText, openrouterModel, autoFailover } = options

  let preferredOrder: ProviderId[]
  switch (mode) {
    case "auto": {
      const quick = looksLikeQuickPrompt(lastUserText)
      preferredOrder = quick
        ? ["groq", "cerebras", "gemini", "openrouter"]
        : ["gemini", "groq", "cerebras", "openrouter"]
      break
    }
    case "main":
      preferredOrder = autoFailover
        ? ["gemini", "groq", "cerebras", "openrouter"]
        : ["gemini"]
      break
    case "backup":
      preferredOrder = autoFailover
        ? ["groq", "cerebras", "gemini", "openrouter"]
        : ["groq", "cerebras"]
      break
    case "extra":
      preferredOrder = autoFailover
        ? ["openrouter", "gemini", "groq", "cerebras"]
        : ["openrouter"]
      break
  }

  const configured = preferredOrder.filter(isProviderConfigured)

  // Put providers currently in cooldown at the end so live ones are tried first.
  const active: ProviderId[] = []
  const cooled: ProviderId[] = []
  for (const id of configured) {
    if (getCooldownRemainingSec(id) > 0) {
      cooled.push(id)
    } else {
      active.push(id)
    }
  }

  return [...active, ...cooled].map((provider) => ({
    provider,
    modelId: getProviderModelId(provider, openrouterModel),
    providerLabel: PROVIDER_CONFIGS[provider].name,
  }))
}

export function createModelInstance(
  provider: ProviderId,
  modelId: string
): LanguageModel {
  switch (provider) {
    case "gemini": {
      const client = createGoogle({
        apiKey: getEnvValue("GOOGLE_GENERATIVE_AI_API_KEY"),
      })
      return client(modelId)
    }
    case "groq": {
      const client = createGroq({
        apiKey: getEnvValue("GROQ_API_KEY"),
      })
      return client(modelId)
    }
    case "cerebras": {
      const client = createCerebras({
        apiKey: getEnvValue("CEREBRAS_API_KEY"),
      })
      return client(modelId)
    }
    case "openrouter": {
      const client = createOpenAICompatible({
        name: "openrouter",
        baseURL: "https://openrouter.ai/api/v1",
        apiKey: getEnvValue("OPENROUTER_API_KEY"),
        headers: {
          "HTTP-Referer": "http://localhost:3000",
          "X-Title": "Jetpack Cat",
        },
      })
      return client.chatModel(modelId)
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
  if (lower.includes("401") || lower.includes("unauthorized") || lower.includes("api key")) {
    return { reason: "Invalid or missing API key", isRateLimit: false }
  }
  if (lower.includes("404") || lower.includes("not found") || lower.includes("deprecat")) {
    return { reason: "Model unavailable or retired", isRateLimit: false }
  }
  if (lower.includes("timeout") || lower.includes("etimedout") || lower.includes("network")) {
    return { reason: "Network timeout", isRateLimit: false }
  }

  const trimmed = raw.length > 90 ? `${raw.slice(0, 87)}...` : raw
  return { reason: trimmed, isRateLimit: false }
}
