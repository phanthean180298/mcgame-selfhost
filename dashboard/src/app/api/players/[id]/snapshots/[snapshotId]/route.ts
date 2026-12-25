import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { withAdmin } from "@/lib/server/with-admin"
import { parseId, type SnapshotDifference, templateKey } from "@/lib/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const NAMES_PER_REQUEST = 200

type DbClient = ReturnType<typeof createAdminClient>
type NameRow = { item_id: number; template_table_name: string; name: string }

const EQUIPMENT_TABLE = "equipt_template"

/** Names only help reading; without them the page still shows the codes. */
async function loadNames(
    db: DbClient,
    ids: number[]
): Promise<Record<string, string>> {
    const unique = [...new Set(ids)]
    const groups = Array.from(
        { length: Math.ceil(unique.length / NAMES_PER_REQUEST) },
        (_, at) =>
            unique.slice(at * NAMES_PER_REQUEST, (at + 1) * NAMES_PER_REQUEST)
    )
    const answers = await Promise.all(
        groups.map(group =>
            db
                .from("vw_item_source")
                .select("item_id, template_table_name, name")
                .in("item_id", group)
        )
    )
    const failed = answers.find(answer => answer.error)
    if (failed) console.error("item names not loaded", failed.error?.message)
    const rows = answers.flatMap(answer => (answer.data ?? []) as NameRow[])
    return Object.fromEntries(
        rows.map(row => [
            templateKey(
                row.template_table_name === EQUIPMENT_TABLE,
                row.item_id
            ),
            row.name,
        ])
    )
}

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
    const names = await loadNames(
        db,
        difference.items.map(item => item.template_id)
    )
    return NextResponse.json({ ...difference, names })
}

export const GET = withAdmin("support", handleGet)
