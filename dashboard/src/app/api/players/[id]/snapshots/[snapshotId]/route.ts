import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { withAdmin } from "@/lib/server/with-admin"
import { loadItemNames } from "@/lib/server/item-names"
import { parseId, type SnapshotDifference } from "@/lib/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; snapshotId: string }> }
) {
    const { id, snapshotId } = await params
    const playerId = parseId(id)
    const copyId = parseId(snapshotId)
    if (!playerId || !copyId) {
        return jsonError({
            code: "invalid_snapshot",
            message: API_MESSAGES.common.invalidRequest,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }

    const db = createAdminClient()
    const { data, error } = await db
        .schema("player")
        .rpc("compare_character_snapshot", {
            p_snapshot_id: copyId,
            p_character_id: playerId,
        })
    if (error) {
        console.error("copy not compared", error.message)
        return jsonError({
            code: "snapshots_unavailable",
            message: API_MESSAGES.admin.snapshotsUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    if (!data) {
        return jsonError({
            code: "snapshot_not_found",
            message: API_MESSAGES.admin.snapshotNotFound,
            status: HTTP_STATUS.NOT_FOUND,
        })
    }
    const difference = data as SnapshotDifference
    const names = await loadItemNames(
        db,
        difference.items.map(item => item.template_id)
    )
    return NextResponse.json({ ...difference, names })
}

export const GET = withAdmin("support", handleGet)
