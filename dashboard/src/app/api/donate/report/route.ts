import { NextResponse } from "next/server"

import { donateUnavailable } from "@/lib/server/donate-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const REPORT_DAYS = 31

async function handleGet() {
    const { data, error } = await createAdminClient().rpc("donate_report", {
        p_days: REPORT_DAYS,
    })
    if (error) return donateUnavailable("report not read", error.message)
    return NextResponse.json(data)
}

export const GET = withAdmin("operator", handleGet)
