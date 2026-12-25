import { type NextRequest, NextResponse } from "next/server"

import { type BagRow, checkRows } from "@/lib/bag-contents"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { resolveAwardNames } from "@/lib/server/award-names"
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
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const ITEM_TABLE = 29

async function handleGet(request: NextRequest) {
    const bag = parseId(request.nextUrl.searchParams.get("itemId"))
    if (!bag) return dataRefused("unknown_record")
    const db = createAdminClient()
    try {
        const [item, rows, usage, history] = await Promise.all([
            db
                .schema("data")
                .from("data_tbl_item_template")
                .select("id, name, description, info, type, use_type")
                .eq("id", bag)
                .maybeSingle(),
            db.rpc("game_data_state", { p_subject: "bag", p_record: bag }),
            db.rpc("item_usage", { p_type: ITEM_TABLE, p_item: bag }),
            readChanges(db, "bag", bag),
        ])
        const error = item.error ?? rows.error ?? usage.error
        if (error) throw new Error(error.message)
        if (!item.data) return dataRefused("unknown_record")
        const past = history.changes.flatMap(change => [
            ...(change.before as BagRow[]),
            ...(change.after as BagRow[]),
        ])
        const names = await resolveAwardNames(db, [
            ...(rows.data as BagRow[]),
            ...past,
        ])
        return NextResponse.json({
            item: item.data,
            rows: rows.data,
            usage: usage.data,
            names: Object.fromEntries(names),
            ...history,
        })
    } catch (error) {
        return dataUnavailable("bag not read", String(error))
    }
}

/** Replaces all rows of a bag at once: `{itemId, rows, version, reason}`. */
async function handlePut(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
    > | null
    const bag = parseId(body?.itemId)
    const version = parseVersion(body?.version)
    const rows = checkRows(body?.rows)
    const session = await readAdminSessionFromRequest(request)
    if (!bag || version === null || !rows || !session) {
        return dataRefused("invalid")
    }
    return dataAnswer(
        "bag not saved",
        await createAdminClient().rpc("save_game_data", {
            p_subject: "bag",
            p_record: bag,
            p_state: rows,
            p_version: version,
            p_actor: session.user || session.userId,
            p_reason: parseReason(body?.reason),
        })
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
