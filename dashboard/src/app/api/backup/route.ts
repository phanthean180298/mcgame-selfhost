import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet() {
    const db = createAdminClient()
    const [server, characters] = await Promise.all([
        db.from("backup_status").select("*").maybeSingle(),
        db.schema("player").rpc("snapshot_summary").single(),
    ])
    const error = server.error ?? characters.error
    if (error) {
        console.error("backup state not read", error.message)
        return jsonError({
            code: "backup_unavailable",
            message: API_MESSAGES.admin.backupUnavailable,
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        })
    }
    return NextResponse.json({
        server: server.data,
        characters: characters.data,
        now: new Date().toISOString(),
    })
}

export const GET = withAdmin("viewer", handleGet)
