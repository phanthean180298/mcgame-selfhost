import type { NextRequest } from "next/server"

import { dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { LEAST_GIVERS, pickNumber, TRANSFER_DAYS } from "@/lib/transfers"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

const START_DAYS = 7
const START_GIVERS = 2

/** Accounts that receive from several others, those with a shared address first. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const { data, error } = await createAdminClient().rpc("list_funnels", {
        p_days: pickNumber(searchParams.get("days"), TRANSFER_DAYS, START_DAYS),
        p_least: pickNumber(
            searchParams.get("least"),
            LEAST_GIVERS,
            START_GIVERS
        ),
        p_limit: PAGE_SIZE,
        p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
    })
    if (error) return dataUnavailable("funnels not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
