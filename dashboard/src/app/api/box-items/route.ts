import { NextResponse } from "next/server"

import type { BagSummary } from "@/lib/bag-contents"
import { dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet() {
    const { data, error } = await createAdminClient().rpc("bag_overview")
    if (error) return dataUnavailable("bags not listed", error.message)
    const bags = (data as BagSummary[]).filter(bag => bag.source !== "other")
    return NextResponse.json({ bags })
}

export const GET = withAdmin("viewer", handleGet)
