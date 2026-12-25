import type { NextRequest } from "next/server"

import { RANKING_REFUSALS } from "@/lib/rankings"
import { answered, readActor, unavailable } from "@/lib/server/answers"
import { readObject } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet() {
    const { data, error } = await createAdminClient()
        .schema("player")
        .rpc("list_ranking_snapshots")
    if (error) return unavailable("ranking results not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

async function handlePost(request: NextRequest) {
    const body = await readObject(request)
    return answered(
        "ranking result not kept",
        await createAdminClient().schema("player").rpc("take_ranking_snapshot", {
            p_category: String(body?.category ?? ""),
            p_note: String(body?.note ?? ""),
            p_actor: await readActor(request),
        }),
        RANKING_REFUSALS
    )
}

export const GET = withAdmin("viewer", handleGet)
export const POST = withAdmin("operator", handlePost)
