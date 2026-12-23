import type { NextRequest } from "next/server"

import type { AdminSession } from "@/lib/admin-auth"
import { createAdminClient } from "@/lib/supabase/admin"

const MAX_LOGGED_BODY_CHARS = 64_000

async function readLoggedBody(request: NextRequest): Promise<unknown> {
    const text = await request
        .clone()
        .text()
        .catch(() => "")
    if (!text) return null
    if (text.length > MAX_LOGGED_BODY_CHARS) return { truncated: true }
    try {
        return JSON.parse(text)
    } catch {
        return { unreadable: true }
    }
}

/** Records a dashboard write before it runs. Returns null when the log is not available. */
export async function beginGmAction(
    request: NextRequest,
    session: AdminSession
): Promise<number | null> {
    const body = await readLoggedBody(request)
    const { data, error } = await createAdminClient()
        .schema("player")
        .rpc("record_gm_action", {
            p_actor: session.user || session.userId,
            p_source: "dashboard",
            p_action: `${request.method} ${request.nextUrl.pathname}`,
            p_target_id: null,
            p_payload: {
                query: Object.fromEntries(request.nextUrl.searchParams),
                body,
            },
            p_reason: null,
        })
    if (error) {
        console.error("gm log failed", error.message)
        return null
    }
    return Number(data)
}

export async function finishGmAction(
    id: number,
    succeeded: boolean
): Promise<void> {
    const { error } = await createAdminClient()
        .schema("player")
        .rpc("finish_gm_action", { p_id: id, p_succeeded: succeeded })
    if (error) console.error("gm log outcome not stored", error.message)
}
