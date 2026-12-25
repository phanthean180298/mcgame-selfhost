import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { parseId } from "@/lib/server/game-data-api"
import { watchAnswer, watchRefused } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handleDelete(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    const session = await readAdminSessionFromRequest(request)
    if (!id || !session) return watchRefused("gone")
    return watchAnswer(
        "address rule not ended",
        await createAdminClient().rpc("end_address_rule", {
            p_id: id,
            p_actor: session.user || session.userId,
        })
    )
}

export const DELETE = withAdmin("operator", handleDelete)
