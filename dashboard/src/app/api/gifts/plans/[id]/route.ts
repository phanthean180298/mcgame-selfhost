import type { NextRequest } from "next/server"

import { parsePlanRows, type PlanRow } from "@/lib/plan-rows"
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
import { readRewardNames } from "@/lib/server/reward-names"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handleGet(_request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    if (!id) return dataRefused("unknown_record")
    const db = createAdminClient()
    try {
        const [state, code, history] = await Promise.all([
            db.rpc("plan_state", { p_record: id }),
            db
                .schema("data")
                .from("data_tbl_plan")
                .select("st, t")
                .eq("id", id)
                .maybeSingle(),
            readChanges(db, "plan", id),
        ])
        const error = state.error ?? code.error
        if (error) throw new Error(error.message)
        if (!state.data || !code.data) return dataRefused("unknown_record")
        const rows = [
            ...(state.data as PlanRow[]),
            ...history.changes.flatMap(change => [
                ...(change.before as PlanRow[]),
                ...(change.after as PlanRow[]),
            ]),
        ]
        return Response.json({
            code: code.data.st,
            type: Number(code.data.t),
            rows: state.data,
            names: await readRewardNames(
                db,
                rows.map(row => ({ type: row.table, award_id: row.item }))
            ),
            ...history,
        })
    } catch (error) {
        return dataUnavailable("plan not read", String(error))
    }
}

/** Replaces the rows of one pool: `{rows, version, reason}`. New rows have no id. */
async function handlePut(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const version = parseVersion(body?.version)
    const rows = parsePlanRows(body?.rows)
    const session = await readAdminSessionFromRequest(request)
    if (!id || version === null || !rows || !session) {
        return dataRefused("invalid")
    }
    return dataAnswer(
        "plan not saved",
        await createAdminClient().rpc("save_game_data", {
            p_subject: "plan",
            p_record: id,
            p_state: rows,
            p_version: version,
            p_actor: session.user || session.userId,
            p_reason: parseReason(body?.reason),
        })
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
