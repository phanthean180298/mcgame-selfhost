import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { ADMIN_SERVER_ENDPOINTS } from "@/lib/api/endpoints"
import { jsonError } from "@/lib/api/response"
import { proxyPlayerAction } from "@/lib/server/player-action"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const LIST_LIMIT = 100
const COLUMNS =
    "id, character_id, character_name, kind, message, reported_character_id, reported_name, status, answer, answered_by, created_at, answered_at"

async function handleGet(request: NextRequest) {
    const status =
        request.nextUrl.searchParams.get("status") === "answered"
            ? "answered"
            : "open"
    const { data, error } = await createAdminClient()
        .schema("player")
        .from("support_requests")
        .select(COLUMNS)
        .eq("status", status)
        .order("id", { ascending: status === "open" })
        .limit(LIST_LIMIT)
    if (error) {
        console.error("support request list failed", error.message)
        return jsonError({
            code: "support_unavailable",
            message: API_MESSAGES.admin.reportUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({ requests: data })
}

async function handlePost(request: NextRequest) {
    return proxyPlayerAction(
        request,
        ADMIN_SERVER_ENDPOINTS.supportAnswer,
        "answer_support"
    )
}

export const GET = withAdmin("support", handleGet)
export const POST = withAdmin("support", handlePost)
