export type BagSource = "table" | "rule" | "empty" | "other"

export type BagSummary = {
    id: number
    name: string
    source: BagSource
    note: string
    rows: number
    held: number
    found: boolean
}

export type BagRow = {
    type: number
    award_id: number
    count: number
    rate: number
    quality: number
    pre_name_type: number
    payload: Record<string, unknown>
}

export type DrawKind = "sure" | "draw" | "choice"

export type DataChange = {
    id: number
    before: unknown
    after: unknown
    actor: string
    reason: string
    undo_of: number | null
    created_at: string
}

export const BAG_SOURCE_LABELS: Record<BagSource, string> = {
    table: "Mở theo bảng này",
    rule: "Mở theo luật máy chủ",
    empty: "Chưa có ruột",
    other: "Không phải túi",
}

export const DRAW_LABELS: Record<DrawKind, string> = {
    sure: "Luôn có",
    draw: "Rút 1 món",
    choice: "Người chơi tự chọn",
}

export const DATA_REFUSALS: Record<string, string> = {
    not_a_bag: "Vật phẩm này không thuộc loại mở được.",
    has_rule:
        "Túi này mở theo luật viết trong máy chủ, không sửa ruột ở đây được.",
    too_many: "Quá nhiều: tối đa 100 dòng, và 60 pet hoặc trang bị mỗi dòng.",
    too_many_drops: "Quá nhiều: tối đa 200 dòng.",
    holds_itself: "Túi không được chứa chính nó.",
    unknown_award: "Có phần thưởng không tồn tại trong dữ liệu game.",
    mixed_choice:
        "Túi tự chọn chỉ gồm dòng tự chọn, và chỉ có vật phẩm, trang bị, pet.",
    never_opens: "Mọi dòng đều có trọng số 0 nên túi không ra gì.",
    wrong_rows: "Bảng này có số dòng cố định, không thêm hay bớt dòng được.",
    first_row_needed:
        "Dòng đầu tiên phải ở lại vì nó giữ chỗ cho mã này. Đổi món hoặc đặt tỉ lệ 0.",
    sending: "Quà còn đang gửi. Đợi gửi xong rồi thu hồi của từng người.",
    unknown: "Không tìm thấy lần gửi này.",
    stale: "Có người vừa sửa mục này. Tải lại rồi sửa tiếp.",
    unchanged: "Chưa có gì thay đổi.",
    unknown_record: "Không tìm thấy mục này.",
    invalid: "Số liệu không hợp lệ.",
}

const MAX_ROWS = 100
const MAX_COUNT = 1_000_000_000
const MAX_RATE = 1_000_000

export function drawKind(row: Pick<BagRow, "payload">): DrawKind {
    if (row.payload.choice === true) return "choice"
    return row.payload.guaranteed === true ? "sure" : "draw"
}

export function withDrawKind(row: BagRow, kind: DrawKind): BagRow {
    const { guaranteed: _sure, choice: _choice, ...rest } = row.payload
    const mark =
        kind === "sure"
            ? { guaranteed: true }
            : kind === "choice"
              ? { choice: true }
              : {}
    return { ...row, payload: { ...rest, ...mark } }
}

function pool(rows: BagRow[]): number[] {
    return rows.map(row => (drawKind(row) === "draw" && row.rate > 0 ? row.rate : 0))
}

/**
 * The share of each row, from 0 to 1. The game server rolls a number from 1 to the largest weight and then takes
 * one of the rows whose weight is at least that number, each with the same share. So a share is not weight / sum.
 */
export function drawShares(rows: BagRow[]): number[] {
    const weights = pool(rows)
    const steps = [...new Set(weights.filter(weight => weight > 0))].sort(
        (a, b) => a - b
    )
    const largest = steps.at(-1) ?? 0
    const parts = steps.map((step, at) => ({
        step,
        share:
            (step - (steps[at - 1] ?? 0)) /
            largest /
            weights.filter(weight => weight >= step).length,
    }))
    return rows.map((row, at) => {
        if (drawKind(row) !== "draw") return drawKind(row) === "sure" ? 1 : 0
        return parts
            .filter(part => part.step <= weights[at])
            .reduce((sum, part) => sum + part.share, 0)
    })
}

/** Opens the bag many times as the server does and counts how often each row came. Nothing is given to anyone. */
export function tryBag(
    rows: BagRow[],
    times: number,
    random: () => number = Math.random
): number[] {
    const weights = pool(rows)
    const largest = Math.max(0, ...weights)
    const hits = rows.map(row => (drawKind(row) === "sure" ? times : 0))
    if (largest === 0) return hits
    for (let turn = 0; turn < times; turn++) {
        const roll = 1 + Math.floor(random() * largest)
        const open = weights.flatMap((weight, at) => (weight >= roll ? [at] : []))
        hits[open[Math.floor(random() * open.length)]] += 1
    }
    return hits
}

export function formatShare(share: number): string {
    return `${(share * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`
}

function whole(value: unknown, low: number, high: number): number | null {
    return Number.isInteger(value) &&
        (value as number) >= low &&
        (value as number) <= high
        ? (value as number)
        : null
}

function checkRow(input: unknown): BagRow | null {
    if (!input || typeof input !== "object") return null
    const row = input as Record<string, unknown>
    const type = whole(row.type, 12, 36)
    const award_id = whole(row.award_id, 0, 1_000_000_000)
    const count = whole(row.count, 1, MAX_COUNT)
    const rate = whole(row.rate, 0, MAX_RATE)
    const pre_name_type = whole(row.pre_name_type, 0, 5)
    const quality = row.quality
    const payload = row.payload
    if (
        type === null ||
        award_id === null ||
        count === null ||
        rate === null ||
        pre_name_type === null ||
        typeof quality !== "number" ||
        !(quality >= 0 && quality <= 25) ||
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
    ) {
        return null
    }
    return {
        type,
        award_id,
        count,
        rate,
        quality,
        pre_name_type,
        payload: payload as Record<string, unknown>,
    }
}

export function checkRows(input: unknown): BagRow[] | null {
    if (!Array.isArray(input) || input.length > MAX_ROWS) return null
    const rows = input.map(checkRow)
    return rows.every(row => row !== null) ? rows : null
}

export type ItemFields = {
    name: string
    description: string | null
    info?: string | null
    price: number
    stack_max?: number | null
    bind_type: number
    tradable: number
    req_level: number
}

export const ITEM_FIELD_LABELS: Record<keyof ItemFields, string> = {
    name: "Tên",
    description: "Mô tả",
    info: "Ghi chú dùng",
    price: "Giá gốc (bạc)",
    stack_max: "Xếp chồng tối đa",
    bind_type: "Khóa",
    tradable: "Bán được cho cửa hàng",
    req_level: "Cấp dùng",
}

/** Only the fields that differ, so a save never writes back what someone else changed. */
export function changedFields(
    before: Record<string, unknown>,
    after: Record<string, unknown>
): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(after).filter(([key, value]) => before[key] !== value)
    )
}

export function plainText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
}
