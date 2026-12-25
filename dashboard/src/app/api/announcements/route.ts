import type { NextRequest } from "next/server"

import {
    ANNOUNCEMENT_REFUSALS,
    HISTORY_SIZE,
    parseAnnouncement,
    textProblem,
} from "@/lib/announcements"
import { answered, readActor, refused, unavailable } from "@/lib/server/answers"
import { readObject } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

async function handleGet(request: NextRequest) {
    const page = parsePage(request.nextUrl.searchParams.get("page"))
    const { data, error } = await createAdminClient().rpc(
        "list_announcements",
        { p_limit: HISTORY_SIZE, p_offset: page * HISTORY_SIZE }
    )
    if (error) return unavailable("announcements not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

/** Only stores it: the game server takes it within seconds, and the list then shows how many it reached. */
async function handlePost(request: NextRequest) {
    const wanted = parseAnnouncement(await readObject(request))
    if (!wanted) return refused("invalid_time", ANNOUNCEMENT_REFUSALS.invalid_time)
    const problem = textProblem(wanted.body)
    if (problem) return refused("invalid_text", problem)
    return answered(
        "announcement not stored",
        await createAdminClient().rpc("add_announcement", {
            p_kind: wanted.kind,
            p_body: wanted.body,
            p_send_at: wanted.send_at,
            p_every: wanted.every_minutes,
            p_until: wanted.until,
            p_actor: await readActor(request),
        }),
        ANNOUNCEMENT_REFUSALS
    )
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("operator", handlePost)
