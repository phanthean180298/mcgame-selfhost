import type { NextRequest } from "next/server"

import { RANKING_REFUSALS } from "@/lib/rankings"
import { answered, refused } from "@/lib/server/answers"
import { parseId } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handleDelete(_request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    if (!id) return refused("gone", RANKING_REFUSALS.gone)
    return answered(
        "character not shown again",
        await createAdminClient()
            .schema("player")
            .rpc("show_in_ranking", { p_character_id: id }),
        RANKING_REFUSALS
    )
}

export const DELETE = withAdmin("operator", handleDelete)
