/** Reward tables of the game server, as it publishes them at start. No imports, so `node --test` can load this file. */

export type RewardField = {
    key: string
    label: string
    kind: "number" | "item" | "medal" | "title" | "pet"
    low: number
    high: number
    whole: boolean
}

export type RewardRow = Record<string, number>

export type RewardDefinition = {
    key: string
    group: string
    title: string
    note: string
    shown: boolean
    labels: string[] | null
    fields: RewardField[]
    /** The cells of every row add up to this, for chances that share one draw. */
    total?: number
}

export type RewardTable = {
    id: number
    definition: RewardDefinition
    defaults: RewardRow[]
    state: RewardRow[] | null
}

const MAX_ROWS = 500
const TOTAL_SLACK = 1e-6

/** Group of the chances the page "Tỉ lệ" shows; the other groups are gifts. */
export const RATE_GROUP = "Tỉ lệ"

export function hasFixedRows(definition: RewardDefinition): boolean {
    return (definition.labels?.length ?? 0) > 0
}

export function cellProblem(
    field: RewardField,
    value: unknown
): string | null {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return `${field.label}: chưa có số.`
    }
    if (field.whole && !Number.isInteger(value)) {
        return `${field.label}: phải là số nguyên.`
    }
    if (value < field.low || value > field.high) {
        return `${field.label}: từ ${field.low} đến ${field.high.toLocaleString("vi-VN")}.`
    }
    return null
}

/** The first thing wrong with the rows, in words, or null. */
export function rowsProblem(
    definition: RewardDefinition,
    rows: RewardRow[]
): string | null {
    if (rows.length > MAX_ROWS) return `Tối đa ${MAX_ROWS} dòng.`
    if (
        hasFixedRows(definition) &&
        rows.length !== definition.labels?.length
    ) {
        return "Bảng này có số dòng cố định."
    }
    for (const [at, row] of rows.entries()) {
        for (const field of definition.fields) {
            const problem = cellProblem(field, row[field.key])
            if (problem) {
                return `${definition.labels?.[at] ?? `Dòng ${at + 1}`}, ${problem}`
            }
        }
        const sum = definition.fields.reduce(
            (total, field) => total + row[field.key],
            0
        )
        if (
            definition.total &&
            Math.abs(sum - definition.total) > TOTAL_SLACK
        ) {
            return `${definition.labels?.[at] ?? `Dòng ${at + 1}`}: cộng lại phải đúng ${definition.total}, hiện là ${sum.toLocaleString("vi-VN")}.`
        }
    }
    return null
}

/** The numbers of a table in one line, rows apart by a semicolon when they have more than one column. */
export function numbersText(
    definition: RewardDefinition,
    rows: RewardRow[]
): string {
    const isOneColumn = definition.fields.length === 1
    return rows
        .map(row =>
            definition.fields
                .map(field => row[field.key].toLocaleString("vi-VN"))
                .join(" / ")
        )
        .join(isOneColumn ? ", " : "; ")
}

/** Rows as the server may read them: only the known columns, all numbers. */
export function parseRows(value: unknown): RewardRow[] | null {
    if (!Array.isArray(value) || value.length > MAX_ROWS) return null
    const isRow = (row: unknown): row is RewardRow =>
        typeof row === "object" &&
        row !== null &&
        Object.values(row).every(
            cell => typeof cell === "number" && Number.isFinite(cell)
        )
    return value.every(isRow) ? value : null
}

export function newRow(definition: RewardDefinition): RewardRow {
    return Object.fromEntries(
        definition.fields.map(field => [
            field.key,
            field.kind === "number" ? field.low : 0,
        ])
    )
}

/** Table number used by the award search: things, medals, titles and pets. */
export const AWARD_TABLES = { item: 29, medal: 4, title: 33, pet: 12 } as const

/** The real chance of a row in percent, for a table that is drawn by its "share" column; otherwise null. */
export function rowShare(
    definition: RewardDefinition,
    rows: RewardRow[],
    at: number
): number | null {
    if (!definition.fields.some(field => field.key === "share")) return null
    const total = rows.reduce((sum, row) => sum + (row.share || 0), 0)
    return total > 0 ? ((rows[at]?.share || 0) / total) * 100 : 0
}

/** What a change did, one line for each cell or row that differs. */
export function rowChanges(
    definition: RewardDefinition,
    before: RewardRow[],
    after: RewardRow[],
    textOf: (field: RewardField, value: number) => string
): string[] {
    const whole = (row: RewardRow) =>
        definition.fields
            .map(field => `${field.label} ${textOf(field, row[field.key])}`)
            .join(", ")
    const lines: string[] = []
    for (let at = 0; at < Math.max(before.length, after.length); at++) {
        const name = definition.labels?.[at] ?? `Dòng ${at + 1}`
        const [old, now] = [before[at], after[at]]
        if (!old) lines.push(`Thêm ${name}: ${whole(now)}`)
        else if (!now) lines.push(`Bỏ ${name}: ${whole(old)}`)
        else {
            for (const field of definition.fields) {
                if (old[field.key] === now[field.key]) continue
                lines.push(
                    `${name}, ${field.label}: ${textOf(field, old[field.key])} thành ${textOf(field, now[field.key])}`
                )
            }
        }
    }
    return lines
}
