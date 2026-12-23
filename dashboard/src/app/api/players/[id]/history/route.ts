import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const PAGE_SIZE = 100

async function handleGet(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const playerId = Number((await params).id)
    if (!Number.isSafeInteger(playerId) || playerId <= 0) {
        return jsonError({
            code: "invalid_player",
            message: API_MESSAGES.common.invalidRequestPayload,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }

    const db = createAdminClient().schema("player")
    const [currency, items, gm] = await Promise.all([
        db
            .from("currency_ledger")
            .select("id, currency, delta, balance, reason, created_at")
            .eq("character_id", playerId)
            .order("id", { ascending: false })
            .limit(PAGE_SIZE),
        db
            .from("item_ledger")
            .select(
                "id, item_id, template_id, action, from_character_id, to_character_id, old_count, new_count, reason, created_at"
            )
            .or(
                `from_character_id.eq.${playerId},to_character_id.eq.${playerId}`
            )
            .order("id", { ascending: false })
            .limit(PAGE_SIZE),
        db
            .from("gm_action_log")
            .select("id, actor, source, action, reason, succeeded, created_at")
            .eq("target_id", playerId)
            .order("id", { ascending: false })
            .limit(PAGE_SIZE),
    ])

    const error = currency.error ?? items.error ?? gm.error
    if (error) {
        console.error("player history failed", error.message)
        return jsonError({
            code: "history_unavailable",
            message: API_MESSAGES.admin.historyUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({
        currency: currency.data,
        items: items.data,
        gm: gm.data,
    })
}

export const GET = withAdmin("viewer", handleGet)
