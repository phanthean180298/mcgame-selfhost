import type { NextRequest } from "next/server"

import { dataRefused, dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const MAX_FOUND = 10
const MAX_NAME = 50

/** Characters whose name holds the words, or with that number, to choose who gets a mail. */
async function handleGet(request: NextRequest) {
    const search = (request.nextUrl.searchParams.get("search") ?? "").trim()
    if (!search || search.length > MAX_NAME) return dataRefused("invalid")
    const characters = createAdminClient()
        .schema("player")
        .from("characters")
        .select("id, name")
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`
    const { data, error } = await (
        /^[1-9]\d{0,14}$/.test(search)
            ? characters.eq("id", Number(search))
            : characters.ilike("name", pattern)
    )
        .order("name")
        .limit(MAX_FOUND)
    if (error) return dataUnavailable("recipients not found", error.message)
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
