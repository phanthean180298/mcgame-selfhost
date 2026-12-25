import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkBoost } from "@/lib/events"
import {
    eventsAnswer,
    eventsRefused,
    eventsUnavailable,
} from "@/lib/server/events-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handlePost(request: NextRequest) {
    const checked = checkBoost(
        await request.json().catch(() => null),
        Date.now()
    )
    if ("problem" in checked) return eventsRefused(checked.problem)
    const { value } = checked
    return eventsAnswer(
        "boost not saved",
        await createAdminClient().rpc("add_timed_multiplier", {
            p_exp: value.exp_rate,
            p_drop: value.drop_rate,
            p_gold: value.gold_rate,
            p_starts: value.starts_at,
            p_ends: value.ends_at,
            p_note: value.note,
        })
    )
}

async function handleDelete(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as {
        id?: unknown
    } | null
    if (!Number.isSafeInteger(body?.id)) {
        return eventsRefused(API_MESSAGES.common.invalidRequest)
    }
    const { data, error } = await createAdminClient().rpc(
        "cancel_timed_multiplier",
        { p_id: body?.id }
    )
    if (error) return eventsUnavailable("boost not cancelled", error.message)
    if (data !== true) return eventsRefused(API_MESSAGES.admin.boostGone)
    return Response.json({ ok: true })
}

export const POST = withAdmin("owner", handlePost)
export const DELETE = withAdmin("owner", handleDelete)
