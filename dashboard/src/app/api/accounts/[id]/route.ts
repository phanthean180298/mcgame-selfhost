import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { unavailable } from "@/lib/server/answers"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const ACCOUNT_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

type Context = { params: Promise<{ id: string }> }

function notFound() {
    return jsonError({
        code: "account_not_found",
        message: API_MESSAGES.admin.accountMissing,
        status: HTTP_STATUS.NOT_FOUND,
    })
}

async function handleGet(_request: NextRequest, context: Context) {
    const { id } = await context.params
    if (!ACCOUNT_ID.test(id)) return notFound()
    const { data, error } = await createAdminClient().rpc("account_overview", {
        p_id: id,
    })
    if (error) return unavailable("account not read", error.message)
    return data ? Response.json(data) : notFound()
}

export const GET = withAdmin("operator", handleGet)
