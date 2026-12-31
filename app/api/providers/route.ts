import { NextResponse } from "next/server"

import { getProviderStatus } from "@/lib/ai/router"
import { isEncryptionConfigured } from "@/lib/crypto/keys"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import {
  createSupabaseServerClient,
  getCurrentUserSummary,
  loadUserKeyHints,
} from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function GET() {
  const supabaseEnabled = isSupabaseConfigured()
  const encryptionEnabled = isEncryptionConfigured()

  let user = null
  let userKeys = {}
  let userHints = {}

  if (supabaseEnabled) {
    try {
      const supabase = await createSupabaseServerClient()
      if (supabase) {
        user = await getCurrentUserSummary(supabase)
        if (user) {
          const loaded = await loadUserKeyHints(supabase, user.id)
          userKeys = loaded.presence
          userHints = loaded.hints
        }
      }
    } catch {
      // Fail open to shared server status if auth lookup temporarily fails.
    }
  }

  return NextResponse.json(
    getProviderStatus({
      userKeys,
      userHints,
      user,
      supabaseEnabled,
      encryptionEnabled,
    }),
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  )
}
