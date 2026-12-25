import type { NextRequest } from "next/server"

import { ANNOUNCEMENT_REFUSALS } from "@/lib/announcements"
import { answered, readActor, refused } from "@/lib/server/answers"
import { parseId } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handleDelete(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    if (!id) return refused("gone", ANNOUNCEMENT_REFUSALS.gone)
    return answered(
        "announcement not cancelled",
        await createAdminClient().rpc("cancel_announcement", {
            p_id: id,
            p_actor: await readActor(request),
        }),
        ANNOUNCEMENT_REFUSALS
    )
}

export const DELETE = withAdmin("operator", handleDelete)
