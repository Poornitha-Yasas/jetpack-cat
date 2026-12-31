import { NextResponse } from "next/server"

import { getProviderStatus } from "@/lib/ai/router"

export const dynamic = "force-dynamic"

export async function GET() {
  return NextResponse.json(getProviderStatus(), {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  })
}
