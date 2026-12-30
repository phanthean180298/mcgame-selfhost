import type { DataChange } from "@/lib/bag-contents"
import type { LootStateRow } from "@/lib/loot-changes"
import { resolveAwardNames } from "@/lib/server/award-names"
import { readChanges } from "@/lib/server/game-data-api"
import type { createAdminClient } from "@/lib/supabase/admin"

type DbClient = ReturnType<typeof createAdminClient>

/** The changes of a drop list with the names of everything that was ever in it. */
export async function readLootChanges(
    db: DbClient,
    subject: "loot" | "boss_loot",
    record: number
): Promise<{
    changes: DataChange[]
    version: number
    origin: number
    names: Record<string, string>
}> {
    const history = await readChanges(db, subject, record)
    const rows = history.changes.flatMap(change => [
        ...(change.before as LootStateRow[]),
        ...(change.after as LootStateRow[]),
    ])
    const names = await resolveAwardNames(
        db,
        rows.map(row => ({ award_id: row.item_id, type: row.type }))
    )
    return { ...history, names: Object.fromEntries(names) }
}
