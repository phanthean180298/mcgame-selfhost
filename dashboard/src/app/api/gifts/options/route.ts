import type { NextRequest } from "next/server"

import { AWARD_TABLES } from "@/lib/reward-tables"
import {
    dataRefused,
    dataUnavailable,
    parseId,
} from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const SOURCES: Readonly<Record<number, { table: string; name: string }>> = {
    [AWARD_TABLES.item]: { table: "data_tbl_item_template", name: "name" },
    [AWARD_TABLES.medal]: { table: "data_tbl_medal", name: "name" },
    [AWARD_TABLES.title]: { table: "data_tbl_title", name: "n" },
    19: { table: "data_tbl_equipt_template", name: "name" },
    12: { table: "data_tbl_creature", name: "name" },
}
const MAX_FOUND = 12
const MAX_NAME = 80

/** Things of one kind by name or number: `?table=29&search=`. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const source = SOURCES[Number(searchParams.get("table"))]
    const search = (searchParams.get("search") ?? "").trim()
    if (!source || !search || search.length > MAX_NAME) {
        return dataRefused("invalid")
    }
    const things = createAdminClient()
        .schema("data")
        .from(source.table)
        .select(`id, name:${source.name}`)
    const id = /^\d+$/.test(search) ? parseId(search) : null
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`
    const { data, error } = await (
        id ? things.eq("id", id) : things.ilike(source.name, pattern)
    )
        .order("id")
        .limit(MAX_FOUND)
    if (error) return dataUnavailable("things not found", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
