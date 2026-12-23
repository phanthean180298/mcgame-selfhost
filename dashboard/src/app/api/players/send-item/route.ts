import type { NextRequest } from "next/server"

import { ADMIN_SERVER_ENDPOINTS } from "@/lib/api/endpoints"
import { proxyPlayerAction } from "@/lib/server/player-action"
import { withAdmin } from "@/lib/server/with-admin"

export const dynamic = "force-dynamic"

async function handlePost(request: NextRequest) {
    return proxyPlayerAction(
        request,
        ADMIN_SERVER_ENDPOINTS.playerSendItem,
        "send_item"
    )
}

export const POST = withAdmin("viewer", handlePost)
