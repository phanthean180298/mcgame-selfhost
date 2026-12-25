import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { normalizeReason } from "@/lib/admin/policy"
import {
    parseReward,
    RANKING_REFUSALS,
    tierForDatabase,
    tiersProblem,
} from "@/lib/rankings"
import { answered, readActor, refused, unavailable } from "@/lib/server/answers"
import { parseId } from "@/lib/server/game-data-api"
import { readItemNames } from "@/lib/server/item-names"
import { readObject } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { itemKey } from "@/lib/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ id: string }> }

async function handleGet(_request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    if (!id) return refused("gone", RANKING_REFUSALS.gone)
    const { data, error } = await createAdminClient()
        .schema("player")
        .from("ranking_snapshot_rows")
        .select("place, character_id, name, guild, value")
        .eq("snapshot_id", id)
        .order("place")
    if (error) return unavailable("ranking result not read", error.message)
    return Response.json({ rows: data })
}

/** Rewards one kept result by mail. The database allows it once for each result. */
async function handlePost(request: NextRequest, context: Context) {
    const id = parseId((await context.params).id)
    if (!id) return refused("gone", RANKING_REFUSALS.gone)
    const body = await readObject(request)
    if (!normalizeReason(body?.reason)) {
        return refused(
            "admin_reason_required",
            API_MESSAGES.admin.reasonRequired
        )
    }
    const reward = parseReward(body)
    if (!reward) return refused("invalid", RANKING_REFUSALS.invalid)
    const problem = tiersProblem(reward.tiers)
    if (problem) return refused("invalid_tier", problem)

    const db = createAdminClient()
    const gifts = reward.tiers.filter(tier => tier.item_id !== 0)
    const names = await readItemNames(
        db,
        gifts.map(tier => tier.item_id)
    ).catch(() => null)
    if (!names) return unavailable("ranking not rewarded", "names not read")
    if (
        gifts.some(
            tier => !Object.hasOwn(names, itemKey(tier.item_type, tier.item_id))
        )
    ) {
        return refused("unknown_item", RANKING_REFUSALS.unknown_item)
    }
    return answered(
        "ranking not rewarded",
        await db.schema("player").rpc("reward_ranking", {
            p_snapshot_id: id,
            p_subject: reward.subject,
            p_body: reward.body,
            p_tiers: reward.tiers.map(tierForDatabase),
            p_actor: await readActor(request),
        }),
        RANKING_REFUSALS
    )
}

export const GET = withAdmin("viewer", handleGet)
export const POST = withAdmin("operator", handlePost)
