import type { NextRequest } from "next/server"

import { RANKING_REFUSALS } from "@/lib/rankings"
import { answered, readActor, refused } from "@/lib/server/answers"
import { parseId, parseReason } from "@/lib/server/game-data-api"
import { readObject } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handlePost(request: NextRequest) {
    const body = await readObject(request)
    const id = parseId(String(body?.character_id ?? ""))
    if (!id) return refused("gone", RANKING_REFUSALS.gone)
    return answered(
        "character not hidden",
        await createAdminClient().schema("player").rpc("hide_from_ranking", {
            p_character_id: id,
            p_reason: parseReason(body?.reason),
            p_actor: await readActor(request),
        }),
        RANKING_REFUSALS
    )
}

export const POST = withAdmin("operator", handlePost)
