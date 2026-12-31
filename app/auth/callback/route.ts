import { NextResponse } from "next/server"

import { createSupabaseServerClient } from "@/lib/supabase/server"

function getRedirectOrigin(request: Request, origin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host")
  const isLocalEnv = process.env.NODE_ENV === "development"
  if (!isLocalEnv && forwardedHost) {
    return `https://${forwardedHost}`
  }
  return origin
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  let next = searchParams.get("next") ?? "/"

  if (!next.startsWith("/") || next.startsWith("//")) {
    next = "/"
  }

  const baseOrigin = getRedirectOrigin(request, origin)

  if (code) {
    const supabase = await createSupabaseServerClient()
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error) {
        const target = new URL(next, baseOrigin)
        target.searchParams.set("auth", "signed-in")
        return NextResponse.redirect(target.toString())
      }
    }
  }

  return NextResponse.redirect(`${baseOrigin}/?auth=error`)
}
