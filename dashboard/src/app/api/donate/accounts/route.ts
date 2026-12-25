import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { donateUnavailable } from "@/lib/server/donate-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet(request: NextRequest) {
    const search = (request.nextUrl.searchParams.get("search") ?? "").trim()
    if (search.length < 2) return NextResponse.json({ accounts: [] })
    const { data, error } = await createAdminClient().rpc(
        "find_donate_accounts",
        { p_search: search.slice(0, 50) }
    )
    if (error) return donateUnavailable("accounts not searched", error.message)
    return NextResponse.json({ accounts: data })
}

export const GET = withAdmin("operator", handleGet)
