import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { normalizeReason } from "@/lib/admin/policy"
import { resolveAdminAccess } from "@/lib/server/admin-session"
import {
    donateRefused,
    donateUnavailable,
    readBody,
} from "@/lib/server/donate-api"
import { denyRole, withAdmin } from "@/lib/server/with-admin"
import { parseId } from "@/lib/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const REFUSALS: Readonly<Record<string, string>> = {
    no_order: API_MESSAGES.admin.donateNoOrder,
    already: API_MESSAGES.admin.donateAlreadyReversed,
}

async function handlePost(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const access = await resolveAdminAccess()
    if (access.status !== "ok") return denyRole()
    const orderId = parseId((await params).id)
    const body = (await readBody(request)) as { reason?: unknown } | null
    const reason = normalizeReason(body?.reason)
    if (!orderId || !reason) {
        return donateRefused(
            "invalid_reversal",
            API_MESSAGES.common.invalidRequest
        )
    }
    const { data, error } = await createAdminClient()
        .rpc("reverse_donate", {
            p_order_id: orderId,
            p_reason: reason,
            p_admin: access.session.user || access.session.userId,
        })
        .single<{ status: string; donate_owed: number; coin_owed: number }>()
    if (error) return donateUnavailable("order not reversed", error.message)
    const refusal = REFUSALS[data.status]
    if (refusal) return donateRefused(data.status, refusal)
    return NextResponse.json({
        donateOwed: data.donate_owed,
        coinOwed: data.coin_owed,
    })
}

export const POST = withAdmin("owner", handlePost)
