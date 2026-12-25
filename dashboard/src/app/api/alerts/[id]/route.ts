import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { parseId, parseReason } from "@/lib/server/game-data-api"
import { readObject, watchAnswer, watchRefused } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isStatus } from "@/lib/watch"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handlePost(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    const body = await readObject(request)
    const session = await readAdminSessionFromRequest(request)
    if (!id || !session || !isStatus(body?.status)) {
        return watchRefused("invalid")
    }
    return watchAnswer(
        "alert not decided",
        await createAdminClient().rpc("decide_player_alert", {
            p_id: id,
            p_status: body.status,
            p_note: parseReason(body.note),
            p_actor: session.user || session.userId,
        })
    )
}

export const POST = withAdmin("operator", handlePost)
