import { cookies } from "next/headers"

import type { ProviderId } from "@/lib/ai/config"
import {
  decryptApiKey,
  encryptApiKey,
  isEncryptionConfigured,
} from "@/lib/crypto/keys"

export const PERSONAL_KEYS_COOKIE = "jetpack_cat_keys"

type PersonalKeyMap = Partial<Record<ProviderId, string>>

export async function readPersonalKeysFromCookies(): Promise<PersonalKeyMap> {
  if (!isEncryptionConfigured()) return {}

  const cookieStore = await cookies()
  const raw = cookieStore.get(PERSONAL_KEYS_COOKIE)?.value
  if (!raw) return {}

  try {
    const decrypted = decryptApiKey(raw)
    const parsed: unknown = JSON.parse(decrypted)
    if (!parsed || typeof parsed !== "object") return {}

    const record = parsed as Record<string, unknown>
    const result: PersonalKeyMap = {}
    for (const id of ["gemini", "groq"] as const) {
      const value = record[id]
      if (typeof value === "string" && value.trim().length > 0) {
        result[id] = value.trim()
      }
    }
    return result
  } catch {
    return {}
  }
}

export function encodePersonalKeysCookie(keys: PersonalKeyMap): string | null {
  const clean: PersonalKeyMap = {}
  for (const id of ["gemini", "groq"] as const) {
    const value = keys[id]?.trim()
    if (value) {
      clean[id] = value
    }
  }
  if (Object.keys(clean).length === 0) {
    return null
  }
  return encryptApiKey(JSON.stringify(clean))
}

export function getPersonalKeysCookieOptions(clear = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: clear ? 0 : 60 * 60 * 24 * 90,
  }
}
