import type { NextRequest } from "next/server"

import { dataRefused, dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** Goods of one shop. The data also has the shops 0 and -1. */
async function handleGet(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const shop = Number((await context.params).id)
    if (!Number.isInteger(shop) || shop < -1 || shop > 100_000) {
        return dataRefused("unknown_record")
    }
    const { data, error } = await createAdminClient().rpc("shop_goods", {
        p_shop: shop,
    })
    if (error) return dataUnavailable("goods not read", error.message)
    return Response.json({ goods: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
