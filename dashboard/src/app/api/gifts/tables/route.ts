import { dataUnavailable } from "@/lib/server/game-data-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

/** Every reward table the game server published, with whether somebody changed it. */
async function handleGet() {
    const { data, error } = await createAdminClient()
        .schema("data")
        .from("reward_tables")
        .select("id, definition, defaults, state")
        .order("place")
    if (error) return dataUnavailable("reward tables not listed", error.message)
    return Response.json({
        tables: (data ?? []).map(table => ({
            id: table.id,
            definition: table.definition,
            rows: (table.state ?? table.defaults).length,
            isEdited: table.state !== null,
        })),
    })
}

export const GET = withAdmin("viewer", handleGet)
