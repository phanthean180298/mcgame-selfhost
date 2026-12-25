import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import {
    DONATE_SWITCH_KEY,
    donateRefused,
    donateUnavailable,
    readBody,
} from "@/lib/server/donate-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handlePut(request: NextRequest) {
    const body = (await readBody(request)) as { isEnabled?: unknown } | null
    if (typeof body?.isEnabled !== "boolean") {
        return donateRefused(
            "invalid_switch",
            API_MESSAGES.common.invalidRequest
        )
    }
    const { error } = await createAdminClient()
        .from("gm_settings")
        .upsert({ key: DONATE_SWITCH_KEY, value: body.isEnabled })
    if (error) return donateUnavailable("switch not saved", error.message)
    return NextResponse.json({ isEnabled: body.isEnabled })
}

export const PUT = withAdmin("owner", handlePut)
