/** Prize pools of the plan table: wishing tree, star palace, mirage, treasure maps, event bags. No imports. */

export type PlanRow = {
    id: number | null
    table: number
    item: number
    count: number
    rate: number
    quality: number
    bound: number
}

export const PLAN_TYPES = [
    {
        type: 1,
        title: "Ước nguyện kiểu 1",
        note: "Mỗi mã là một lần nâng cấp cây. Lượt ước kiểu 1 rút từ mọi mã của nhóm này.",
    },
    {
        type: 2,
        title: "Ước nguyện kiểu 2 và quà rút của sự kiện",
        note: "Lượt ước kiểu 2 đang rút từ toàn bộ nhóm này, gồm cả quà của sự kiện khác. Rương Ảo Cảnh dùng 2-1455 đến 2-1458.",
    },
    {
        type: 3,
        title: "Ước nguyện kiểu 3 và quà của NPC",
        note: "Lượt ước kiểu 3 đang rút từ toàn bộ nhóm này. Ảo Cảnh dùng 3-1446 đến 3-1454, trong đó 3-1450 đến 3-1454 là ruột túi theo hạng và người chơi nhận mọi dòng.",
    },
    {
        type: 5,
        title: "Bản đồ kho báu",
        note: "Máy chủ chỉ dùng mã 5-2.",
    },
    {
        type: 10,
        title: "Tinh Cung",
        note: "Mã là 10, số cung, cấp. Tỉ lệ từ 0 đến 1, từng dòng quay riêng.",
    },
] as const

const KEYS = ["table", "item", "count", "rate", "quality", "bound"] as const
const MAX_ROWS = 300

export function parsePlanRows(value: unknown): PlanRow[] | null {
    if (!Array.isArray(value) || value.length > MAX_ROWS) return null
    const rows = value.map((raw): PlanRow | null => {
        const row = raw as Record<string, unknown> | null
        if (!row || KEYS.some(key => !Number.isFinite(row[key]))) return null
        const id = row.id ?? null
        if (id !== null && !Number.isSafeInteger(id)) return null
        return {
            id: id as number | null,
            table: row.table as number,
            item: row.item as number,
            count: row.count as number,
            rate: row.rate as number,
            quality: row.quality as number,
            bound: row.bound as number,
        }
    })
    return rows.every(row => row !== null) ? rows : null
}

/** Share of one row when one prize is drawn from the whole pool, in percent. */
export function planShare(rows: PlanRow[], at: number): number {
    const total = rows.reduce((sum, row) => sum + Math.max(row.rate, 0), 0)
    return total > 0 ? (Math.max(rows[at].rate, 0) / total) * 100 : 0
}

export const PLAN_TABLES: Readonly<Record<number, string>> = {
    29: "Vật phẩm",
    19: "Trang bị",
    12: "Pet",
}

/** The first thing wrong with the rows, in words, or null. */
export function planProblem(rows: PlanRow[]): string | null {
    for (const [at, row] of rows.entries()) {
        const where = `Dòng ${at + 1}`
        if (!Number.isInteger(row.count) || row.count < 1) {
            return `${where}: số lượng phải từ 1.`
        }
        if (!(row.rate >= 0)) return `${where}: tỉ lệ phải từ 0.`
        if (!(row.quality >= 0)) return `${where}: chất phải từ 0.`
    }
    return rows.some(row => row.rate > 0) ? null : "Mọi dòng đều có tỉ lệ 0."
}

export function planChanges(
    before: PlanRow[],
    after: PlanRow[],
    nameOf: (row: PlanRow) => string
): string[] {
    const text = (row: PlanRow) =>
        `${nameOf(row)} x${row.count}, tỉ lệ ${row.rate}${row.quality ? `, chất ${row.quality}` : ""}${row.bound ? ", khóa" : ""}`
    const old = new Set(before.map(text))
    const now = new Set(after.map(text))
    return [
        ...before.filter(row => !now.has(text(row))).map(r => `Bỏ: ${text(r)}`),
        ...after.filter(row => !old.has(text(row))).map(r => `Thêm: ${text(r)}`),
    ]
}
