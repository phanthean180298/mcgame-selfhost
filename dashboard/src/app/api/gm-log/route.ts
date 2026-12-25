import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import {
    containsPattern,
    GM_LOG_PAGE_SIZE,
    parseGmLogFilter,
} from "@/lib/gm-log-filter"
import { dayRange } from "@/lib/report-day"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const COLUMNS =
    "id, actor, source, action, target_id, payload, reason, succeeded, created_at"

async function handleGet(request: NextRequest) {
    const filter = parseGmLogFilter(request.nextUrl.searchParams)
    const range = filter?.day ? dayRange(filter.day) : null
    if (!filter || (filter.day && !range)) {
        return jsonError({
            code: "invalid_filter",
            message: API_MESSAGES.common.invalidRequest,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }

    let query = createAdminClient()
        .schema("player")
        .from("gm_action_log")
        .select(COLUMNS)
        .order("id", { ascending: false })
        .limit(GM_LOG_PAGE_SIZE + 1)
    if (filter.actor) query = query.ilike("actor", containsPattern(filter.actor))
    if (filter.action)
        query = query.ilike("action", containsPattern(filter.action))
    if (filter.targetId) query = query.eq("target_id", filter.targetId)
    if (filter.before) query = query.lt("id", filter.before)
    if (range)
        query = query.gte("created_at", range.from).lt("created_at", range.to)

    const { data, error } = await query
    if (error) {
        console.error("gm log not read", error.message)
        return jsonError({
            code: "gm_log_unavailable",
            message: API_MESSAGES.admin.gmLogReadFailed,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({
        rows: data.slice(0, GM_LOG_PAGE_SIZE),
        hasMore: data.length > GM_LOG_PAGE_SIZE,
    })
}

export const GET = withAdmin("operator", handleGet)
