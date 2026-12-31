import { NextResponse } from "next/server"
import { z } from "zod"

import type { ProviderId } from "@/lib/ai/config"
import { isEncryptionConfigured, maskApiKey } from "@/lib/crypto/keys"
import {
  PERSONAL_KEYS_COOKIE,
  encodePersonalKeysCookie,
  getPersonalKeysCookieOptions,
  readPersonalKeysFromCookies,
} from "@/lib/keys/cookie-store"

export const dynamic = "force-dynamic"

const saveKeySchema = z.object({
  provider: z.enum(["gemini", "groq"]),
  apiKey: z
    .string()
    .trim()
    .min(12, "API key looks too short. Copy the full key and try again.")
    .max(256, "API key is too long.")
    .refine((value) => !/\s/.test(value), {
      message: "API key cannot contain spaces or line breaks.",
    }),
})

const deleteKeySchema = z.object({
  provider: z.enum(["gemini", "groq"]),
})

function providerDisplayName(provider: ProviderId): string {
  return provider === "gemini" ? "Google Gemini" : "Groq"
}

async function verifyProviderKey(
  provider: ProviderId,
  apiKey: string
): Promise<{ status: "valid" | "rejected" | "unverified" }> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)

    try {
      const response =
        provider === "gemini"
          ? await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
              { method: "GET", signal: controller.signal, cache: "no-store" }
            )
          : await fetch("https://api.groq.com/openai/v1/models", {
              method: "GET",
              headers: { Authorization: `Bearer ${apiKey}` },
              signal: controller.signal,
              cache: "no-store",
            })

      if (response.ok) {
        return { status: "valid" }
      }

      if (
        response.status === 401 ||
        response.status === 403 ||
        (provider === "gemini" && response.status === 400)
      ) {
        return { status: "rejected" }
      }

      return { status: "unverified" }
    } finally {
      clearTimeout(timer)
    }
  } catch {
    return { status: "unverified" }
  }
}

export async function PUT(req: Request) {
  if (!isEncryptionConfigured()) {
    return NextResponse.json(
      { error: "Personal API key storage is not configured on this server yet." },
      { status: 503 }
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 })
  }

  const parsed = saveKeySchema.safeParse(body)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid API key."
    return NextResponse.json({ error: firstIssue }, { status: 400 })
  }

  const { provider, apiKey } = parsed.data
  const check = await verifyProviderKey(provider, apiKey)

  if (check.status === "rejected") {
    return NextResponse.json(
      {
        error: `That API key was rejected by ${providerDisplayName(provider)}. Double-check you copied the full key.`,
      },
      { status: 400 }
    )
  }

  const currentKeys = await readPersonalKeysFromCookies()
  const nextKeys = { ...currentKeys, [provider]: apiKey }
  const encoded = encodePersonalKeysCookie(nextKeys)
  const keyHint = maskApiKey(apiKey)

  const res = NextResponse.json({
    ok: true,
    provider,
    keyHint,
    verified: check.status === "valid",
  })

  if (encoded) {
    res.cookies.set(
      PERSONAL_KEYS_COOKIE,
      encoded,
      getPersonalKeysCookieOptions(false)
    )
  }

  return res
}

export async function DELETE(req: Request) {
  if (!isEncryptionConfigured()) {
    return NextResponse.json(
      { error: "Personal API key storage is not configured on this server yet." },
      { status: 503 }
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 })
  }

  const parsed = deleteKeySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid provider." }, { status: 400 })
  }

  const currentKeys = await readPersonalKeysFromCookies()
  const nextKeys = { ...currentKeys }
  delete nextKeys[parsed.data.provider]

  const encoded = encodePersonalKeysCookie(nextKeys)
  const res = NextResponse.json({ ok: true, provider: parsed.data.provider })

  if (encoded) {
    res.cookies.set(
      PERSONAL_KEYS_COOKIE,
      encoded,
      getPersonalKeysCookieOptions(false)
    )
  } else {
    res.cookies.set(PERSONAL_KEYS_COOKIE, "", getPersonalKeysCookieOptions(true))
  }

  return res
}
