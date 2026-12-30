import {
    numbersText,
    RATE_GROUP,
    type RewardTable,
} from "@/lib/reward-tables"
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
        tables: ((data ?? []) as RewardTable[]).map(
            ({ id, definition, defaults, state }) => ({
                id,
                definition,
                rows: (state ?? defaults).length,
                isEdited: state !== null,
                numbers:
                    definition.group === RATE_GROUP
                        ? numbersText(definition, state ?? defaults)
                        : undefined,
            })
        ),
    })
}

export const GET = withAdmin("viewer", handleGet)
