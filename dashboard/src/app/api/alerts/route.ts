import type { NextRequest } from "next/server"

import { watchUnavailable } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKind, isStatus, PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const status = searchParams.get("status")
    const kind = searchParams.get("kind")
    const { data, error } = await createAdminClient().rpc(
        "list_player_alerts",
        {
            p_status: isStatus(status) ? status : null,
            p_kind: isKind(kind) ? kind : null,
            p_limit: PAGE_SIZE,
            p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
        }
    )
    if (error) return watchUnavailable("alerts not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("operator", handleGet)
