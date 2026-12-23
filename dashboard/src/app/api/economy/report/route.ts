import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { dayRange } from "@/lib/report-day"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const TOP_LIMIT = 30

async function handleGet(request: NextRequest) {
    const range = dayRange(request.nextUrl.searchParams.get("day") ?? "")
    if (!range) {
        return jsonError({
            code: "invalid_day",
            message: API_MESSAGES.common.invalidRequest,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }

    const db = createAdminClient().schema("player")
    const period = { p_from: range.from, p_to: range.to }
    const [totals, gains, mismatches] = await Promise.all([
        db.rpc("currency_report", period),
        db.rpc("top_currency_gains", { ...period, p_limit: TOP_LIMIT }),
        db.rpc("check_currency_ledger"),
    ])

    const error = totals.error ?? gains.error ?? mismatches.error
    if (error) {
        console.error("economy report failed", error.message)
        return jsonError({
            code: "report_unavailable",
            message: API_MESSAGES.admin.reportUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({
        totals: totals.data,
        gains: gains.data,
        mismatches: mismatches.data,
    })
}

export const GET = withAdmin("viewer", handleGet)
