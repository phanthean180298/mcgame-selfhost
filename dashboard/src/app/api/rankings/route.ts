import type { NextRequest } from "next/server"

import { BOARD_SIZE, isCategory } from "@/lib/rankings"
import { refused, unavailable } from "@/lib/server/answers"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** The board as the database has it now. The game shows its own copy, up to ten minutes old. */
async function handleGet(request: NextRequest) {
    const category = request.nextUrl.searchParams.get("category")
    if (!isCategory(category)) return refused("invalid")
    const db = createAdminClient().schema("player")
    const [board, hidden] = await Promise.all([
        db.rpc("ranking_board", { p_category: category, p_limit: BOARD_SIZE }),
        db.rpc("list_ranking_hidden"),
    ])
    const error = board.error ?? hidden.error
    if (error) return unavailable("ranking not read", error.message)
    return Response.json({ rows: board.data ?? [], hidden: hidden.data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
