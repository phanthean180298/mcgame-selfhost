import { templateKey } from "@/lib/snapshot"
import type { createAdminClient } from "@/lib/supabase/admin"

const NAMES_PER_REQUEST = 200
const EQUIPMENT_TABLE = "equipt_template"

type DbClient = ReturnType<typeof createAdminClient>
type NameRow = { item_id: number; template_table_name: string; name: string }

/** Names by templateKey. A template that does not exist has no entry. Throws when the names cannot be read. */
export async function readItemNames(
    db: DbClient,
    ids: number[]
): Promise<Record<string, string>> {
    const unique = [...new Set(ids)]
    const groups = Array.from(
        { length: Math.ceil(unique.length / NAMES_PER_REQUEST) },
        (_, at) =>
            unique.slice(at * NAMES_PER_REQUEST, (at + 1) * NAMES_PER_REQUEST)
    )
    const answers = await Promise.all(
        groups.map(group =>
            db
                .from("vw_item_source")
                .select("item_id, template_table_name, name")
                .in("item_id", group)
        )
    )
    const failed = answers.find(answer => answer.error)
    if (failed?.error) throw new Error(failed.error.message)
    const rows = answers.flatMap(answer => (answer.data ?? []) as NameRow[])
    return Object.fromEntries(
        rows.map(row => [
            templateKey(
                row.template_table_name === EQUIPMENT_TABLE,
                row.item_id
            ),
            row.name,
        ])
    )
}

/** Names only help reading; without them a page still shows the codes. */
export async function loadItemNames(
    db: DbClient,
    ids: number[]
): Promise<Record<string, string>> {
    try {
        return await readItemNames(db, ids)
    } catch (error) {
        console.error("item names not loaded", error)
        return {}
    }
}
