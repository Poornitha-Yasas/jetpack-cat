import { NextResponse } from "next/server"

import type { ProviderId } from "@/lib/ai/config"
import { getProviderStatus } from "@/lib/ai/router"
import { isEncryptionConfigured, maskApiKey } from "@/lib/crypto/keys"
import { readPersonalKeysFromCookies } from "@/lib/keys/cookie-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const encryptionEnabled = isEncryptionConfigured()
  const userKeys = await readPersonalKeysFromCookies()
  const userHints: Partial<Record<ProviderId, string>> = {}

  for (const id of ["gemini", "groq"] as const) {
    const value = userKeys[id]
    if (value) {
      userHints[id] = maskApiKey(value)
    }
  }

  return NextResponse.json(
    getProviderStatus({
      userKeys,
      userHints,
      encryptionEnabled,
    }),
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  )
}
