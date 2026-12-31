import { createServerClient } from "@supabase/ssr"
import type { SupabaseClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"

import type { AuthUserSummary, ProviderId } from "@/lib/ai/config"
import { decryptApiKey, isEncryptionConfigured } from "@/lib/crypto/keys"
import { getSupabaseConfig } from "@/lib/supabase/config"

export type { AuthUserSummary }

export async function createSupabaseServerClient() {
  const config = getSupabaseConfig()
  if (!config) return null

  const cookieStore = await cookies()

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Called from a Server Component — proxy handles cookie refreshes.
        }
      },
    },
  })
}

export async function getCurrentUserSummary(
  supabase: SupabaseClient
): Promise<AuthUserSummary | null> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null

  const user = data.user
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>
  const name =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : null
  const avatarUrl =
    typeof metadata.avatar_url === "string"
      ? metadata.avatar_url
      : typeof metadata.picture === "string"
        ? metadata.picture
        : null

  return {
    id: user.id,
    email: user.email ?? null,
    name,
    avatarUrl,
  }
}

export async function loadUserKeyHints(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  presence: Partial<Record<ProviderId, string>>
  hints: Partial<Record<ProviderId, string>>
}> {
  const { data, error } = await supabase
    .from("user_api_keys")
    .select("provider, key_hint")
    .eq("user_id", userId)

  const presence: Partial<Record<ProviderId, string>> = {}
  const hints: Partial<Record<ProviderId, string>> = {}

  if (error || !data) {
    return { presence, hints }
  }

  for (const row of data) {
    if (row.provider === "gemini" || row.provider === "groq") {
      const provider: ProviderId = row.provider
      presence[provider] = "configured"
      if (typeof row.key_hint === "string") {
        hints[provider] = row.key_hint
      }
    }
  }

  return { presence, hints }
}

export async function loadUserDecryptedKeys(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  keys: Partial<Record<ProviderId, string>>
  hints: Partial<Record<ProviderId, string>>
}> {
  const keys: Partial<Record<ProviderId, string>> = {}
  const hints: Partial<Record<ProviderId, string>> = {}

  if (!isEncryptionConfigured()) {
    return { keys, hints }
  }

  const { data, error } = await supabase
    .from("user_api_keys")
    .select("provider, encrypted_key, key_hint")
    .eq("user_id", userId)

  if (error || !data) {
    return { keys, hints }
  }

  for (const row of data) {
    if (row.provider !== "gemini" && row.provider !== "groq") continue
    const provider: ProviderId = row.provider
    if (typeof row.key_hint === "string") {
      hints[provider] = row.key_hint
    }
    if (typeof row.encrypted_key !== "string") continue
    try {
      const decrypted = decryptApiKey(row.encrypted_key).trim()
      if (decrypted) {
        keys[provider] = decrypted
      }
    } catch {
      // Skip corrupted/rotated rows so chat falls back cleanly instead of failing.
    }
  }

  return { keys, hints }
}
