import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { ACCOUNTS_PER_PAGE, FILTERS } from "@/lib/accounts"
import { ADMIN_SERVER_ENDPOINTS } from "@/lib/api/endpoints"
import { jsonError } from "@/lib/api/response"
import { fetchAdminServerJSON } from "@/lib/server/admin-server"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { refused, unavailable } from "@/lib/server/answers"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { parsePage } from "@/lib/watch"

export const dynamic = "force-dynamic"

const MAX_SEARCH = 100
const ACCOUNT_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

type Sessions = { items?: { accountId?: string }[] }

/** Accounts online now, or null when the game server does not answer. */
async function readOnline(request: NextRequest): Promise<string[] | null> {
    const session = await readAdminSessionFromRequest(request)
    if (!session) return null
    try {
        const { items = [] } = await fetchAdminServerJSON<Sessions>(
            session,
            ADMIN_SERVER_ENDPOINTS.playerSessions
        )
        const ids = items.map(item => item.accountId ?? "")
        return [...new Set(ids.filter(id => ACCOUNT_ID.test(id)))]
    } catch (error) {
        console.error("online players not read", error)
        return null
    }
}

async function handleGet(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const search = (searchParams.get("search") ?? "").trim()
    const filter = searchParams.get("filter") ?? ""
    if (search.length > MAX_SEARCH || !Object.hasOwn(FILTERS, filter)) {
        return refused("invalid")
    }
    const online = await readOnline(request)
    if (filter === "online" && !online) {
        return jsonError({
            code: "game_server_unavailable",
            message: API_MESSAGES.admin.onlineUnknown,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    const { data, error } = await createAdminClient().rpc("search_accounts", {
        p_search: search,
        p_filter: filter || null,
        p_online: online ?? [],
        p_limit: ACCOUNTS_PER_PAGE,
        p_offset: parsePage(searchParams.get("page")) * ACCOUNTS_PER_PAGE,
    })
    if (error) return unavailable("accounts not listed", error.message)
    return Response.json({ rows: data ?? [], online })
}

export const GET = withAdmin("operator", handleGet)
