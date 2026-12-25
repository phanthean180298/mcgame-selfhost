import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import {
    readObject,
    watchAnswer,
    watchRefused,
    watchUnavailable,
} from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isAddressStart, PAGE_SIZE, parsePage, parseRule } from "@/lib/watch"

export const dynamic = "force-dynamic"

const FEWEST_ACCOUNTS = 2

async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const address = (searchParams.get("address") ?? "").trim()
    if (!isAddressStart(address)) return watchRefused("invalid_address")
    const isEvery = searchParams.get("every") === "1"
    const { data, error } = await createAdminClient().rpc("list_addresses", {
        p_address: address,
        p_least: isEvery ? 1 : FEWEST_ACCOUNTS,
        p_limit: PAGE_SIZE,
        p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
    })
    if (error) return watchUnavailable("addresses not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

/** Puts one address on the pass list or blocks it for some hours. */
async function handlePost(request: NextRequest) {
    const rule = parseRule(await readObject(request))
    const session = await readAdminSessionFromRequest(request)
    if (!rule || !session) return watchRefused("invalid")
    return watchAnswer(
        "address rule not saved",
        await createAdminClient().rpc("set_address_rule", {
            p_address: rule.address,
            p_kind: rule.kind,
            p_hours: rule.hours,
            p_reason: rule.reason,
            p_actor: session.user || session.userId,
        })
    )
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("operator", handlePost)
