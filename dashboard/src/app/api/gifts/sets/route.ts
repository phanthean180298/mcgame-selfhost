import type { NextRequest } from "next/server"

import { GIFT_SETS } from "@/lib/gift-sets-data"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { dataRefused, dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** Which sets are switched on, and how many rows the bags they describe hold in the game now. */
async function handleGet() {
    const db = createAdminClient()
    const bags = GIFT_SETS.flatMap(set => (set.bag ? [set.bag] : []))
    const [on, held] = await Promise.all([
        db.from("gift_sets_on").select("key, switched_by, switched_at"),
        db
            .schema("data")
            .from("bag_contents")
            .select("item_id")
            .in("item_id", bags),
    ])
    const error = on.error ?? held.error
    if (error) return dataUnavailable("gift sets not read", error.message)
    const bagRows: Record<string, number> = {}
    for (const { item_id } of held.data ?? []) {
        bagRows[item_id] = (bagRows[item_id] ?? 0) + 1
    }
    return Response.json({ on: on.data ?? [], bagRows })
}

/** Switches one set: `{key, isOn}`. Nobody gets anything from it; it only becomes usable in a mail or a code. */
async function handlePut(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as {
        key?: unknown
        isOn?: unknown
    } | null
    const session = await readAdminSessionFromRequest(request)
    const set = GIFT_SETS.find(one => one.key === body?.key)
    if (!set || !session || typeof body?.isOn !== "boolean") {
        return dataRefused("invalid")
    }
    const table = createAdminClient().from("gift_sets_on")
    const { error } = body.isOn
        ? await table.upsert(
              {
                  key: set.key,
                  switched_by: session.user || session.userId,
              },
              { onConflict: "key", ignoreDuplicates: true }
          )
        : await table.delete().eq("key", set.key)
    if (error) return dataUnavailable("gift set not switched", error.message)
    return Response.json({ ok: true })
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
