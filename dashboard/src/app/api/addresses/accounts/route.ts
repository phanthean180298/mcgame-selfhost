import type { NextRequest } from "next/server"

import { watchRefused, watchUnavailable } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isAddressStart } from "@/lib/watch"

export const dynamic = "force-dynamic"

async function handleGet(request: NextRequest) {
    const address = request.nextUrl.searchParams.get("address") ?? ""
    if (!address || !isAddressStart(address)) {
        return watchRefused("invalid_address")
    }
    const { data, error } = await createAdminClient().rpc(
        "list_address_accounts",
        { p_address: address }
    )
    if (error) {
        return watchUnavailable(
            "accounts of an address not read",
            error.message
        )
    }
    return Response.json({ rows: data ?? [] })
}

export const GET = withAdmin("operator", handleGet)
