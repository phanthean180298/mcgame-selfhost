import type { NextRequest } from "next/server"

import { normalizeReason } from "@/lib/admin/policy"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { dataRefused, dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { MAIL_LIMITS } from "@/lib/system-mail"

export const dynamic = "force-dynamic"

const MAX_BATCH = 100

/** Takes back what nobody has opened yet: `{batch, recipients, reason}`. Without recipients, from everyone. */
async function handlePost(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const session = await readAdminSessionFromRequest(request)
    const reason = normalizeReason(body?.reason)
    const batch = body?.batch
    const recipients = body?.recipients ?? null
    const isList =
        Array.isArray(recipients) &&
        recipients.length > 0 &&
        recipients.length <= MAIL_LIMITS.recipients &&
        recipients.every(id => Number.isSafeInteger(id) && id > 0)
    if (
        !session ||
        !reason ||
        typeof batch !== "string" ||
        !batch ||
        batch.length > MAX_BATCH ||
        (recipients !== null && !isList)
    ) {
        return dataRefused("invalid")
    }
    const actor = session.user || session.userId
    const { data, error } = await createAdminClient().rpc("recall_gift", {
        p_batch: batch,
        p_recipients: recipients,
        p_actor: actor,
    })
    if (error) return dataUnavailable("gift not taken back", error.message)
    const answer = data as { status: string; taken: number; claimed: number }
    if (answer.status !== "recalled") return dataRefused(answer.status)
    console.info(
        JSON.stringify({
            event: "admin_action",
            userId: session.userId,
            role: session.role,
            action: "recall_mail",
            targetId: batch,
            reason,
        })
    )
    return Response.json({ taken: answer.taken, claimed: answer.claimed })
}

export const POST = withAdmin("operator", handlePost)
