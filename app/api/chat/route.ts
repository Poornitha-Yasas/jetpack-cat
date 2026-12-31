import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai"
import { z } from "zod"

import {
  CHAT_MODE_MAP,
  buildSystemInstructions,
  getProviderLabel,
  type ChatMode,
  type CatUIMessage,
  type FailoverEntry,
  type LanguagePref,
} from "@/lib/ai/config"
import {
  buildCandidateChain,
  classifyProviderError,
  clearProviderCooldown,
  createModelInstance,
  getProviderStatus,
  markProviderCooldown,
} from "@/lib/ai/router"
import { isEncryptionConfigured } from "@/lib/crypto/keys"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import {
  createSupabaseServerClient,
  loadUserDecryptedKeys,
} from "@/lib/supabase/server"

export const maxDuration = 60

const requestSchema = z.object({
  messages: z.array(z.any()).min(1),
  mode: z.preprocess(
    (v) => (v === "extra" ? "auto" : v),
    z.enum(["auto", "main", "backup"]).default("auto")
  ),
  persona: z.enum(["balanced", "deep", "coder", "concise"]).default("balanced"),
  language: z.enum(["auto", "en", "si"]).default("auto"),
  autoFailover: z.boolean().default(true),
})

function extractLastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg.role === "user") {
      return msg.parts
        .filter((part): part is { type: "text"; text: string } => part.type === "text")
        .map((part) => part.text)
        .join(" ")
    }
  }
  return ""
}

function hasSinhala(text: string): boolean {
  return /[\u0D80-\u0DFF]/.test(text)
}

function buildDemoReply(
  prompt: string,
  mode: ChatMode,
  language: LanguagePref
): string {
  const modeInfo = CHAT_MODE_MAP[mode]
  const cleanPrompt = prompt.trim()
  const shortPrompt =
    cleanPrompt.length > 100 ? `${cleanPrompt.slice(0, 97)}…` : cleanPrompt
  const lower = cleanPrompt.toLowerCase()
  const replyInSinhala = language === "si" || (language === "auto" && hasSinhala(cleanPrompt))

  if (replyInSinhala) {
    return `ආයුබෝවන්! මම **Jetpack Cat**. ඔයා ඇහුවේ: **"${shortPrompt}"**

දැනට මම **Preview mode** එකේ වැඩ කරන්නේ — ඔයා තවම free AI key එකක් connect කරලා නැති නිසා. හැබැයි chat, mic voice typing, Sinhala / English සහ search links දැන්ම පාවිච්චි කරන්න පුළුවන්!

#### Live AI එකක් connect කරන්නේ කොහොමද?
1. උඩ තියෙන **Settings** බොත්තම ඔබන්න.
2. **Free API Keys** tab එකට ගිහින් **Google** වලින් sign in වෙන්න.
3. Gemini හෝ Groq free key එක paste කරලා **Save** ඔබන්න — එවිට phone/laptop දෙකේම sync වේ!

ඔයාට ඕන දෙයක් සිංහලෙන් හෝ English වලින් අහන්න!`
  }

  if (/^(hi|hello|hey|ayubowan|good (morning|afternoon|evening))\b/i.test(lower)) {
    return `Hey there! I'm **Jetpack Cat**, your personal AI assistant.

I'm currently in **Preview mode** until a free API key is connected, so feel free to look around — try the **Mic** button, **Sleep Mode**, or the animated **Search** bar above the composer!

When you're ready for live AI answers, open **Settings → Free API Keys**, sign in with Google, and paste a free key from Google AI Studio (Gemini) or Groq.`
  }

  if (/black hole/i.test(lower)) {
    return `### How Black Holes Work (Simple Version)

A **black hole** is a spot in space where gravity is so strong that nothing — not even light — can escape.

- **How it forms:** When a huge star runs out of fuel, it collapses under its own weight into a tiny, super-dense point.
- **Event horizon:** The invisible "point of no return" around it. Anything that crosses that line stays inside forever.
- **Fun fact:** If the Earth became a black hole, it would have to be squeezed down to the size of a **marble**!

> *This is a friendly Preview answer.* Connect a free key inside **Settings → Free API Keys** to chat live using **${modeInfo.label}**.`
  }

  if (/message|email|reschedule|meeting/i.test(lower)) {
    return `Here is a warm, polite message you can send right away:

> Hi [Name], hope your day is going well! Something unexpected came up on my end — would it be okay if we moved our meeting tomorrow afternoon to [new time/day] instead? Thanks so much for understanding, and sorry for the short notice!

Want it more **casual** or more **formal**? Connect a free key in **Settings → Free API Keys** so I can tailor replies live to your exact situation.`
  }

  if (/plan|day|productive|schedule|routine/i.test(lower)) {
    return `### A Calm, Productive Day Plan

- **Morning (Focus):** Pick **1 big task** and give it 60–90 calm minutes before checking social apps.
- **Midday (Reset):** Step away for lunch, water, and a 10-minute walk with no screen.
- **Afternoon (Light wins):** Knock out 2–3 small errands or replies in one quick batch.
- **Evening (Unwind):** Write down tomorrow's top task so your brain can fully rest tonight.

> *You're viewing Jetpack Cat Preview.* Open **Settings → Free API Keys** to unlock live answers with **${modeInfo.label}**.`
  }

  return `Hi! I got your message: **"${shortPrompt}"**

I'm running in **Preview mode** right now because no free API key is connected yet — though the whole interface is ready to go.

#### Turn on live free AI in 1 minute
1. Click **Settings** in the top bar and open **Free API Keys**.
2. Sign in with **Google** to paste and sync your own free Gemini or Groq key.
3. Self-hosting? Expand the **.env.local template** at the bottom of that tab and restart \`npm run dev\`.`
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    })
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Invalid chat request.", details: parsed.error.flatten() }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    )
  }

  const { mode, persona, language, autoFailover } = parsed.data
  const messages = parsed.data.messages as UIMessage[]
  const lastUserText = extractLastUserText(messages)
  const instructions = buildSystemInstructions(persona, language)
  const startedAt = Date.now()
  let userId: string | null = null
  let userKeys: Partial<Record<"gemini" | "groq", string>> = {}

  if (isSupabaseConfigured() && isEncryptionConfigured()) {
    try {
      const supabase = await createSupabaseServerClient()
      if (supabase) {
        const { data } = await supabase.auth.getClaims()
        const sub = data?.claims?.sub
        if (typeof sub === "string" && sub.length > 0) {
          userId = sub
          const loaded = await loadUserDecryptedKeys(supabase, sub)
          userKeys = loaded.keys
        }
      }
    } catch {
      // Fall back to shared server keys cleanly if auth check fails transiently.
    }
  }

  const status = getProviderStatus({
    userKeys,
    user: userId ? { id: userId, email: null, name: null, avatarUrl: null } : null,
  })

  if (!status.hasAnyKey) {
    const demoText = buildDemoReply(lastUserText, mode, language)
    const textPartId = `cat-demo-${startedAt}`

    const stream = createUIMessageStream<CatUIMessage>({
      execute: async ({ writer }) => {
        writer.write({
          type: "start",
          messageMetadata: {
            mode,
            provider: "demo",
            providerLabel: "Preview",
            model: "jetpack-cat-preview",
            isDemo: true,
            persona,
            createdAt: startedAt,
          },
        })
        writer.write({ type: "text-start", id: textPartId })

        const tokens = demoText.match(/\S+\s*/g) ?? [demoText]
        for (let i = 0; i < tokens.length; i += 3) {
          if (req.signal.aborted) break
          writer.write({
            type: "text-delta",
            id: textPartId,
            delta: tokens.slice(i, i + 3).join(""),
          })
          await sleep(22)
        }

        writer.write({ type: "text-end", id: textPartId })
        writer.write({
          type: "finish",
          finishReason: "stop",
          messageMetadata: {
            mode,
            provider: "demo",
            providerLabel: "Preview",
            model: "jetpack-cat-preview",
            isDemo: true,
            persona,
            latencyMs: Date.now() - startedAt,
            createdAt: startedAt,
          },
        })
      },
    })

    return createUIMessageStreamResponse({ stream })
  }

  const candidates = buildCandidateChain({
    mode,
    lastUserText,
    autoFailover,
    userKeys,
    userId,
  })

  if (candidates.length === 0) {
    const modeLabel = CHAT_MODE_MAP[mode].label
    const errorStream = createUIMessageStream<CatUIMessage>({
      execute: ({ writer }) => {
        const id = `no-key-${Date.now()}`
        writer.write({
          type: "start",
          messageMetadata: {
            mode,
            provider: "demo",
            providerLabel: "Setup Needed",
            model: "unconfigured",
            isDemo: true,
            persona,
            createdAt: startedAt,
          },
        })
        writer.write({ type: "text-start", id })
        writer.write({
          type: "text-delta",
          id,
          delta: `No API key is connected for **${modeLabel}** yet (and Auto-failover is off).\n\nOpen **Settings → AI Brain** to switch to **Smart Auto**, or add the missing free key in **Settings → Free API Keys**.`,
        })
        writer.write({ type: "text-end", id })
        writer.write({
          type: "finish",
          finishReason: "stop",
          messageMetadata: {
            mode,
            provider: "demo",
            providerLabel: "Setup Needed",
            model: "unconfigured",
            isDemo: true,
            persona,
            createdAt: startedAt,
            latencyMs: Date.now() - startedAt,
          },
        })
      },
    })
    return createUIMessageStreamResponse({ stream: errorStream })
  }

  const modelMessages = await convertToModelMessages(messages)

  const stream = createUIMessageStream<CatUIMessage>({
    execute: async ({ writer }) => {
      const failoverTrail: FailoverEntry[] = []

      for (const candidate of candidates) {
        if (req.signal.aborted) break

        const attemptStart = Date.now()
        let emittedText = false
        let textPartId: string | null = null
        let firstTokenMs: number | undefined

        try {
          const model = createModelInstance(
            candidate.provider,
            candidate.modelId,
            candidate.apiKey
          )
          const result = streamText({
            model,
            instructions,
            messages: modelMessages,
            maxRetries: 1,
            abortSignal: req.signal,
          })

          const reader = result.textStream.getReader()
          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            if (!value) continue

            if (!emittedText) {
              emittedText = true
              firstTokenMs = Date.now() - attemptStart
              clearProviderCooldown(candidate.provider, candidate.cooldownScope)
              textPartId = `txt-${candidate.provider}-${Date.now()}`
              writer.write({
                type: "start",
                messageMetadata: {
                  mode,
                  provider: candidate.provider,
                  providerLabel: getProviderLabel(candidate.provider),
                  model: candidate.modelId,
                  keySource: candidate.keySource,
                  failoverTrail:
                    failoverTrail.length > 0 ? [...failoverTrail] : undefined,
                  persona,
                  createdAt: startedAt,
                  latencyMs: firstTokenMs,
                },
              })
              writer.write({ type: "text-start", id: textPartId })
            }

            writer.write({
              type: "text-delta",
              id: textPartId!,
              delta: value,
            })
          }

          if (!emittedText) {
            throw new Error("Empty response stream from provider")
          }

          let totalTokens: number | undefined
          try {
            const usage = await result.totalUsage
            totalTokens = usage?.totalTokens
          } catch {
            // Optional telemetry only
          }

          writer.write({ type: "text-end", id: textPartId! })
          writer.write({
            type: "finish",
            finishReason: "stop",
            messageMetadata: {
              mode,
              provider: candidate.provider,
              providerLabel: getProviderLabel(candidate.provider),
              model: candidate.modelId,
              keySource: candidate.keySource,
              failoverTrail:
                failoverTrail.length > 0 ? [...failoverTrail] : undefined,
              persona,
              latencyMs: Date.now() - attemptStart,
              totalTokens,
              createdAt: startedAt,
            },
          })
          return
        } catch (err) {
          if (req.signal.aborted) return

          const classified = classifyProviderError(err)
          if (classified.isRateLimit) {
            markProviderCooldown(candidate.provider, candidate.cooldownScope)
          }

          if (emittedText && textPartId) {
            writer.write({
              type: "text-delta",
              id: textPartId,
              delta: `\n\n> *Connection paused by ${getProviderLabel(candidate.provider)}: ${classified.reason}*`,
            })
            writer.write({ type: "text-end", id: textPartId })
            writer.write({
              type: "finish",
              finishReason: "error",
              messageMetadata: {
                mode,
                provider: candidate.provider,
                providerLabel: getProviderLabel(candidate.provider),
                model: candidate.modelId,
                keySource: candidate.keySource,
                persona,
                createdAt: startedAt,
                latencyMs: Date.now() - attemptStart,
                failoverTrail: [
                  ...failoverTrail,
                  {
                    provider: getProviderLabel(candidate.provider),
                    reason: classified.reason,
                  },
                ],
              },
            })
            return
          }

          failoverTrail.push({
            provider: getProviderLabel(candidate.provider),
            reason: classified.reason,
          })
        }
      }

      const id = `err-${Date.now()}`
      const summary = failoverTrail
        .map((entry) => `- **${entry.provider}:** ${entry.reason}`)
        .join("\n")

      writer.write({
        type: "start",
        messageMetadata: {
          mode,
          provider: "demo",
          providerLabel: "All Busy",
          model: "failover-exhausted",
          failoverTrail,
          persona,
          createdAt: startedAt,
        },
      })
      writer.write({ type: "text-start", id })
      writer.write({
        type: "text-delta",
        id,
        delta: `### Jetpack Cat couldn't reach your free AI keys right now\n\n${summary}\n\n- Wait about a minute for free rate limits to reset.\n- Check your keys inside **Settings → Free API Keys** and restart \`npm run dev\`.`,
      })
      writer.write({ type: "text-end", id })
      writer.write({
        type: "finish",
        finishReason: "error",
        messageMetadata: {
          mode,
          provider: "demo",
          providerLabel: "All Busy",
          model: "failover-exhausted",
          persona,
          createdAt: startedAt,
          latencyMs: Date.now() - startedAt,
          failoverTrail,
        },
      })
    },
  })

  return createUIMessageStreamResponse({ stream })
}
