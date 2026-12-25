import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkOrder } from "@/lib/donate"
import { resolveAdminAccess } from "@/lib/server/admin-session"
import {
    DONATE_SWITCH_KEY,
    donateRefused,
    donateUnavailable,
    readBody,
} from "@/lib/server/donate-api"
import { twoStepOff } from "@/lib/server/two-step"
import { denyRole, withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const LIST_LIMIT = 100
const COLUMNS =
    "id, amount_vnd, donate, coin, channel, transaction_code, note, created_by, created_at, reversed_at, reversed_by, reverse_reason, accounts(username)"

const REFUSALS: Readonly<Record<string, string>> = {
    off: API_MESSAGES.admin.donateOff,
    no_account: API_MESSAGES.admin.donateNoAccount,
    duplicate: API_MESSAGES.admin.donateDuplicate,
}

async function handleGet() {
    const db = createAdminClient()
    const [orders, setting] = await Promise.all([
        db
            .from("donate_orders")
            .select(COLUMNS)
            .order("id", { ascending: false })
            .limit(LIST_LIMIT),
        db
            .from("gm_settings")
            .select("value")
            .eq("key", DONATE_SWITCH_KEY)
            .maybeSingle(),
    ])
    const error = orders.error ?? setting.error
    if (error) return donateUnavailable("orders not listed", error.message)
    return NextResponse.json({
        orders: orders.data,
        isEnabled: setting.data?.value === true,
        isTestOnly: twoStepOff(),
    })
}

async function handlePost(request: NextRequest) {
    const access = await resolveAdminAccess()
    if (access.status !== "ok") return denyRole()
    const checked = checkOrder(await readBody(request))
    if ("problem" in checked) {
        return donateRefused("invalid_order", checked.problem)
    }
    const order = checked.value
    if (twoStepOff() && order.channel !== "test") {
        return donateRefused("test_only", API_MESSAGES.admin.donateTestOnly)
    }
    const { data, error } = await createAdminClient()
        .rpc("add_donate", {
            p_account_id: order.accountId,
            p_amount_vnd: order.amountVnd,
            p_channel: order.channel,
            p_transaction_code: order.transactionCode,
            p_note: order.note,
            p_admin: access.session.user || access.session.userId,
        })
        .single<{ status: string; order_id: number }>()
    if (error) return donateUnavailable("donate not added", error.message)
    const refusal = REFUSALS[data.status]
    if (refusal) return donateRefused(data.status, refusal)
    return NextResponse.json({ orderId: data.order_id })
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("owner", handlePost)
