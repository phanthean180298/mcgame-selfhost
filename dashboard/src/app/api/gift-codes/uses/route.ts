import type { NextRequest } from "next/server"

import {
    dataRefused,
    dataUnavailable,
    parseId,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

/** Who used the codes of one campaign, newest first. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const campaign = parseId(searchParams.get("campaign"))
    if (!campaign) return dataRefused("unknown_record")
    const { data, error } = await createAdminClient().rpc(
        "list_gift_code_uses",
        {
            p_campaign: campaign,
            p_limit: PAGE_SIZE,
            p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
        }
    )
    if (error) return dataUnavailable("code uses not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
