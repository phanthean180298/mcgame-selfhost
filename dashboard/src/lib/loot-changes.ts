/** What changed between two versions of a drop list. No imports, so tests can load it. */

export type LootStateRow = {
    type: number
    item_id: number
    rate: number
    quality: number
    qid: number | null
    qty_min: number
    qty_max: number
    b?: number
    bound?: boolean
    tier_filter?: string | null
    source_filter?: string | null
    notes?: string | null
    is_active?: boolean
}

const FULL_RATE = 50000

export function ratePercent(rate: number): string {
    const percent = (rate / FULL_RATE) * 100
    return `${percent.toLocaleString("vi-VN", { maximumFractionDigits: 3 })}%`
}

function sameKey(row: LootStateRow): string {
    return JSON.stringify(Object.entries(row).sort())
}

/** Rows without an equal partner on the other side. */
export function lootDiff(
    before: LootStateRow[],
    after: LootStateRow[]
): { removed: LootStateRow[]; added: LootStateRow[] } {
    const spare = new Map<string, number>()
    for (const row of before) {
        const key = sameKey(row)
        spare.set(key, (spare.get(key) ?? 0) + 1)
    }
    const added = after.filter(row => {
        const key = sameKey(row)
        const left = spare.get(key) ?? 0
        if (left > 0) spare.set(key, left - 1)
        return left === 0
    })
    const removed = before.filter(row => {
        const key = sameKey(row)
        const left = spare.get(key) ?? 0
        if (left > 0) spare.set(key, left - 1)
        return left > 0
    })
    return { removed, added }
}

export function lootRowText(row: LootStateRow, name: string): string {
    const count =
        row.qty_min === row.qty_max
            ? `x${row.qty_min}`
            : `x${row.qty_min} đến ${row.qty_max}`
    const isBound = row.b === 1 || row.bound === true
    const quest = row.qid ? `, nhiệm vụ ${row.qid}` : ""
    return `${name} ${count}, ${ratePercent(row.rate)}${isBound ? ", khóa" : ""}${quest}`
}
