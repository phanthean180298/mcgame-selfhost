import type { NextRequest } from "next/server"

import { parseGathering } from "@/lib/gathering"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import {
    dataAnswer,
    dataRefused,
    dataUnavailable,
    parseReason,
    parseVersion,
    readChanges,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** All numbers of gathering are one record. */
const RECORD = 1

async function handleGet() {
    try {
        const db = createAdminClient()
        const history = await readChanges(db, "gathering", RECORD)
        const { data, error } = await db.rpc("gathering_state", {
            p_record: RECORD,
        })
        if (error) throw new Error(error.message)
        return Response.json({ state: data, ...history })
    } catch (error) {
        return dataUnavailable("gathering not read", String(error))
    }
}

/** Odds of the levels and numbers of the kits: `{state, version, reason}`. */
async function handlePut(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const version = parseVersion(body?.version)
    const state = parseGathering(body?.state)
    const session = await readAdminSessionFromRequest(request)
    if (version === null || !state || !session) return dataRefused("invalid")
    return dataAnswer(
        "gathering not saved",
        await createAdminClient().rpc("save_game_data", {
            p_subject: "gathering",
            p_record: RECORD,
            p_state: state,
            p_version: version,
            p_actor: session.user || session.userId,
            p_reason: parseReason(body?.reason),
        })
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
