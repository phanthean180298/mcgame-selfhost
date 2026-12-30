import type { NextRequest } from "next/server"

import {
    AWARD_TABLES,
    parseRows,
    type RewardRow,
    type RewardTable,
    rowsProblem,
} from "@/lib/reward-tables"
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
        const { data, error } = await db
            .schema("data")
            .from("reward_tables")
            .select("id, definition, defaults, state")
            .eq("id", id)
            .maybeSingle()
        if (error) throw new Error(error.message)
        if (!data) return dataRefused("unknown_record")
        const table = data as RewardTable
        const history = await readChanges(db, "reward", id)
        const rows: RewardRow[] = [
            ...table.defaults,
            ...(table.state ?? []),
            ...history.changes.flatMap(change => [
                ...(change.before as RewardRow[]),
                ...(change.after as RewardRow[]),
            ]),
        ]
        const refs = table.definition.fields.flatMap(field =>
            field.kind === "number"
                ? []
                : rows.map(row => ({
                      type: AWARD_TABLES[field.kind as "item"],
                      award_id: row[field.key] ?? 0,
                  }))
        )
        return Response.json({
            table,
            names: await readRewardNames(db, refs),
            ...history,
        })
    } catch (error) {
        return dataUnavailable("reward table not read", String(error))
    }
}

/** Replaces the rows of one table: `{rows, version, reason}`. The rows of the code put it back to the original. */
async function handlePut(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const version = parseVersion(body?.version)
    const rows = parseRows(body?.rows)
    const session = await readAdminSessionFromRequest(request)
    if (!id || version === null || !rows || !session) {
        return dataRefused("invalid")
    }
    const db = createAdminClient()
    const { data, error } = await db
        .schema("data")
        .from("reward_tables")
        .select("definition")
        .eq("id", id)
        .maybeSingle()
    if (error) return dataUnavailable("reward table not read", error.message)
    if (!data) return dataRefused("unknown_record")
    if (rowsProblem((data as RewardTable).definition, rows)) {
        return dataRefused("invalid")
    }
    return dataAnswer(
        "reward table not saved",
        await db.rpc("save_game_data", {
            p_subject: "reward",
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
