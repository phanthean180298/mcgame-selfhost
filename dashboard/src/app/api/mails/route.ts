import type { NextRequest } from "next/server"

import { ADMIN_SERVER_ENDPOINTS } from "@/lib/api/endpoints"
import { dataUnavailable } from "@/lib/server/game-data-api"
import { proxyPlayerAction } from "@/lib/server/player-action"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

/** The log of sent gifts, newest first, with how many mails were opened. */
async function handleGet(request: NextRequest) {
    const page = parsePage(request.nextUrl.searchParams.get("page"))
    const { data, error } = await createAdminClient().rpc("list_gift_sends", {
        p_limit: PAGE_SIZE,
        p_offset: page * PAGE_SIZE,
    })
    if (error) return dataUnavailable("gift sends not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

async function handlePost(request: NextRequest) {
    return proxyPlayerAction(request, ADMIN_SERVER_ENDPOINTS.mails, "send_mail")
}

export const GET = withAdmin("viewer", handleGet)
export const POST = withAdmin("viewer", handlePost)
