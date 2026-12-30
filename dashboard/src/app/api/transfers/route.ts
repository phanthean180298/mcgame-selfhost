import type { NextRequest } from "next/server"

import { dataRefused, dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isAccountId, pickNumber, TRANSFER_DAYS } from "@/lib/transfers"
import { PAGE_SIZE, parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

const WAYS = ["", "trade", "mail"]
const START_DAYS = 7

/** Trades and mails between two different accounts, newest first. */
async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const account = searchParams.get("account") || null
    const way = searchParams.get("way") ?? ""
    if ((account && !isAccountId(account)) || !WAYS.includes(way)) {
        return dataRefused("invalid")
    }
    const { data, error } = await createAdminClient().rpc("list_transfers", {
        p_account: account,
        p_days: pickNumber(searchParams.get("days"), TRANSFER_DAYS, START_DAYS),
        p_way: way,
        p_limit: PAGE_SIZE,
        p_offset: parsePage(searchParams.get("page")) * PAGE_SIZE,
    })
    if (error) return dataUnavailable("transfers not listed", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
