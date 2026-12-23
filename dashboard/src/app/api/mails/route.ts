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

const LIST_LIMIT = 50
const COLUMNS =
    "id, subject, money, gold, template_id, stack_count, recipient_ids, sent_count, created_by, created_at, finished_at"

async function handleGet() {
    const { data, error } = await createAdminClient()
        .schema("player")
        .from("mail_campaigns")
        .select(COLUMNS)
        .order("id", { ascending: false })
        .limit(LIST_LIMIT)
    if (error) {
        console.error("system mail list failed", error.message)
        return jsonError({
            code: "mail_unavailable",
            message: API_MESSAGES.admin.reportUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({ mails: data })
}

async function handlePost(request: NextRequest) {
    return proxyPlayerAction(request, ADMIN_SERVER_ENDPOINTS.mails, "send_mail")
}

export const GET = withAdmin("viewer", handleGet)
export const POST = withAdmin("viewer", handlePost)
