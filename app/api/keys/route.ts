import { NextResponse } from "next/server"
import { z } from "zod"

import type { ProviderId } from "@/lib/ai/config"
import {
  encryptApiKey,
  isEncryptionConfigured,
  maskApiKey,
} from "@/lib/crypto/keys"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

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
  if (!isSupabaseConfigured() || !isEncryptionConfigured()) {
    return NextResponse.json(
      { error: "Personal API key storage is not configured on this server yet." },
      { status: 503 }
    )
  }

  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 }
    )
  }

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) {
    return NextResponse.json(
      { error: "Please sign in with Google to save your own API key." },
      { status: 401 }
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

  const encryptedKey = encryptApiKey(apiKey)
  const keyHint = maskApiKey(apiKey)

  const { error: upsertError } = await supabase.from("user_api_keys").upsert(
    {
      user_id: userData.user.id,
      provider,
      encrypted_key: encryptedKey,
      key_hint: keyHint,
    },
    { onConflict: "user_id,provider" }
  )

  if (upsertError) {
    return NextResponse.json(
      { error: "Could not save your key right now. Please try again." },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    provider,
    keyHint,
    verified: check.status === "valid",
  })
}

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured on this server yet." },
      { status: 503 }
    )
  }

  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 }
    )
  }

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user) {
    return NextResponse.json(
      { error: "Please sign in with Google to manage your API keys." },
      { status: 401 }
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

  const { error: deleteError } = await supabase
    .from("user_api_keys")
    .delete()
    .eq("user_id", userData.user.id)
    .eq("provider", parsed.data.provider)

  if (deleteError) {
    return NextResponse.json(
      { error: "Could not remove your key right now. Please try again." },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true, provider: parsed.data.provider })
}
