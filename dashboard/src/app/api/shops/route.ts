import { dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet() {
    const { data, error } = await createAdminClient().rpc("shop_overview")
    if (error) return dataUnavailable("shops not read", error.message)
    return Response.json({ shops: data ?? [] })
}

export const GET = withAdmin("viewer", handleGet)
