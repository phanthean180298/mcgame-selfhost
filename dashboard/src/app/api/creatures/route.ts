import type { NextRequest } from "next/server"

import { type CreatureRow, groupByMap, readCreatureSearch } from "@/lib/creatures"
import { dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

const MAX_DROPS = 20_000

/** Creatures of the game data, with the maps they stand on and how many drop rows they have. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const search = readCreatureSearch(searchParams.get("search"))
    const from = parsePage(searchParams.get("page")) * PAGE_SIZE
    const db = createAdminClient().schema("data")

    let query = db
        .from("data_tbl_creature")
        .select("id, name, use_lv, class_id, element, catchable", {
            count: "exact",
        })
    if (search && "id" in search) query = query.eq("id", search.id)
    if (search && "name" in search) query = query.ilike("name", search.name)
    const found = await query.order("id").range(from, from + PAGE_SIZE - 1)
    if (found.error) {
        return dataUnavailable("creatures not read", found.error.message)
    }

    const ids = found.data.map(row => Number(row.id))
    const [stands, drops] = await Promise.all([
        db
            .from("data_tbl_map_creature")
            .select("cid, mid, level, boss_flag")
            .in("cid", ids),
        db
            .from("data_tbl_creature_loot")
            .select("cid")
            .in("cid", ids)
            .limit(MAX_DROPS),
    ])
    if (stands.error) {
        return dataUnavailable("creatures not read", stands.error.message)
    }
    if (drops.error) {
        return dataUnavailable("creatures not read", drops.error.message)
    }

    const maps = await db
        .from("data_tbl_map")
        .select("id, name")
        .in("id", [...new Set(stands.data.map(row => Number(row.mid)))])
    if (maps.error) {
        return dataUnavailable("creatures not read", maps.error.message)
    }
    const mapNames = new Map(
        maps.data.map(row => [Number(row.id), String(row.name ?? "")])
    )

    const rows: CreatureRow[] = found.data.map(row => {
        const id = Number(row.id)
        return {
            id,
            name: row.name ?? "",
            level: Number(row.use_lv),
            kind: Number(row.class_id),
            element: Number(row.element),
            catchable: Number(row.catchable) > 0,
            maps: groupByMap(
                stands.data
                .filter(stand => Number(stand.cid) === id)
                .map(stand => ({
                    id: Number(stand.mid),
                    name: mapNames.get(Number(stand.mid)) ?? "",
                    level: Number(stand.level),
                    boss: Number(stand.boss_flag) > 0,
                }))
            ),
            drops: drops.data.filter(drop => Number(drop.cid) === id).length,
        }
    })
    return Response.json({ rows, total: found.count ?? 0 })
}

export const GET = withAdmin("viewer", handleGet)
