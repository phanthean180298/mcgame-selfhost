import { AWARD_TABLES } from "@/lib/reward-tables"
import { resolveAwardNames } from "@/lib/server/award-names"
import type { createAdminClient } from "@/lib/supabase/admin"

type Ref = { type: number; award_id: number }

/** Names by `table:id`, medals included. */
export async function readRewardNames(
    db: ReturnType<typeof createAdminClient>,
    refs: Ref[]
): Promise<Record<string, string>> {
    const medals = [
        ...new Set(
            refs
                .filter(ref => ref.type === AWARD_TABLES.medal && ref.award_id > 0)
                .map(ref => ref.award_id)
        ),
    ]
    const names = await resolveAwardNames(
        db,
        refs.filter(ref => ref.type !== AWARD_TABLES.medal)
    )
    if (medals.length > 0) {
        const { data, error } = await db
            .schema("data")
            .from("data_tbl_medal")
            .select("id, name")
            .in("id", medals)
        if (error) throw new Error(error.message)
        for (const medal of data ?? []) {
            names.set(`${AWARD_TABLES.medal}:${medal.id}`, medal.name)
        }
    }
    return Object.fromEntries(names)
}
