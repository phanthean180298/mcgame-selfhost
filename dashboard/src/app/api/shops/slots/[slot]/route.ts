import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import {
    dataAnswer,
    dataRefused,
    dataUnavailable,
    parseId,
    parseReason,
    parseVersion,
    readChanges,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { parseSlot } from "@/lib/shop-slots"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ slot: string }> }

async function handleGet(_request: NextRequest, context: Context) {
    const slot = parseId((await context.params).slot)
    if (!slot) return dataRefused("unknown_record")
    try {
        return Response.json(
            await readChanges(createAdminClient(), "slot", slot)
        )
    } catch (error) {
        return dataUnavailable("changes of a slot not read", String(error))
    }
}

/** Price, currency, mark and sale state of one good: `{state, version, reason}`. */
async function handlePut(request: NextRequest, context: Context) {
    const slot = parseId((await context.params).slot)
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const version = parseVersion(body?.version)
    const state = parseSlot(body?.state)
    const session = await readAdminSessionFromRequest(request)
    if (!slot || version === null || !state || !session) {
        return dataRefused("invalid")
    }
    return dataAnswer(
        "slot not saved",
        await createAdminClient().rpc("save_game_data", {
            p_subject: "slot",
            p_record: slot,
            p_state: state,
            p_version: version,
            p_actor: session.user || session.userId,
            p_reason: parseReason(body?.reason),
        })
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
