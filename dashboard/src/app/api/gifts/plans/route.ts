import type { NextRequest } from "next/server"

import { PLAN_TYPES } from "@/lib/plan-rows"
import {
    dataRefused,
    dataUnavailable,
    parseId,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

const CODE_START = /^[0-9-]{0,20}$/

/** Prize pools of one kind, by the start of their code or by a thing they hold. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const type = parseId(searchParams.get("type"))
    const search = (searchParams.get("search") ?? "").trim()
    if (
        !PLAN_TYPES.some(kind => kind.type === type) ||
        !CODE_START.test(search)
    ) {
        return dataRefused("invalid")
    }
    const { data, error } = await createAdminClient().rpc("list_plan_codes", {
        p_type: type,
        p_search: search,
        p_item: parseId(searchParams.get("item")),
        p_limit: PAGE_SIZE,
        p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
    })
    if (error) return dataUnavailable("plans not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
