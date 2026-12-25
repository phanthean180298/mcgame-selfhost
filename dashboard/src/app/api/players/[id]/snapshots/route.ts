import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { parseId } from "@/lib/snapshot"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const MAX_COPIES = 100

async function handleGet(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const playerId = parseId((await params).id)
    if (!playerId) {
        return jsonError({
            code: "invalid_player",
            message: API_MESSAGES.common.invalidRequest,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }

    const { data, error } = await createAdminClient()
        .schema("player")
        .from("character_snapshots")
        .select("id, kind, taken_at")
        .eq("character_id", playerId)
        .order("taken_at", { ascending: false })
        .limit(MAX_COPIES)
    if (error) {
        console.error("copies not listed", error.message)
        return jsonError({
            code: "snapshots_unavailable",
            message: API_MESSAGES.admin.snapshotsUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({ copies: data })
}

export const GET = withAdmin("support", handleGet)
