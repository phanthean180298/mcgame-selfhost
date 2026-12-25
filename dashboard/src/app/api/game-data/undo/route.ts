import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import {
    dataAnswer,
    dataRefused,
    parseId,
    parseReason,
    parseVersion,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** Puts a record back to what it was before one change: `{change, version, reason}`. */
async function handlePost(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const change = parseId(body?.change)
    const version = parseVersion(body?.version)
    const session = await readAdminSessionFromRequest(request)
    if (!change || version === null || !session) return dataRefused("invalid")
    return dataAnswer(
        "change not undone",
        await createAdminClient().rpc("undo_game_data", {
            p_change: change,
            p_version: version,
            p_actor: session.user || session.userId,
            p_reason: parseReason(body?.reason),
        })
    )
}

export const POST = withAdmin("operator", handlePost)
