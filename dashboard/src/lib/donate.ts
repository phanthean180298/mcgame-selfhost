/** Rules and wording of donate and coin. No imports, so `node --test` can load this file directly. */

export const VND_STEP = 1_000
export const MAX_ORDER_VND = 100_000_000
const DONATE_PER_STEP = 1
const COIN_PER_STEP = 10
const GOLD_PER_COIN = 10

const EQUIPMENT_TYPE = 2
const ITEM_TYPE = 1

export const CHANNELS: Readonly<Record<string, string>> = {
    bank: "Chuyển khoản",
    momo: "MoMo",
    zalopay: "ZaloPay",
    cash: "Tiền mặt",
    other: "Khác",
    test: "Thử nghiệm",
}

export type Checked<T> = { value: T } | { problem: string }

export type OrderRequest = {
    accountId: string
    amountVnd: number
    channel: string
    transactionCode: string
    note: string
}

export type GiftItem = { id: number; type: number; count: number; bound: boolean }

export type Milestone = {
    id?: number
    coin_needed: number
    name: string
    money: number
    gold: number
    items: GiftItem[]
    is_enabled: boolean
}

export type Good = {
    id?: number
    template_id: number
    item_type: number
    stack_count: number
    is_bound: boolean
    price: number
    account_limit: number
    starts_at: string | null
    ends_at: string | null
    sort_order: number
    is_enabled: boolean
}

type Fields = Record<string, unknown>

function asFields(raw: unknown): Fields {
    return raw && typeof raw === "object" ? (raw as Fields) : {}
}

function isWhole(value: unknown, min: number, max: number): value is number {
    return (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= min &&
        value <= max
    )
}

export function isOrderAmount(value: unknown): value is number {
    return isWhole(value, VND_STEP, MAX_ORDER_VND) && value % VND_STEP === 0
}

export function orderValue(amountVnd: number) {
    const steps = amountVnd / VND_STEP
    const coin = steps * COIN_PER_STEP
    return { donate: steps * DONATE_PER_STEP, coin, gold: coin * GOLD_PER_COIN }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function checkOrder(raw: unknown): Checked<OrderRequest> {
    const { accountId, amountVnd, channel, transactionCode, note } =
        asFields(raw)
    if (typeof accountId !== "string" || !UUID.test(accountId)) {
        return { problem: "Chưa chọn tài khoản" }
    }
    if (!isOrderAmount(amountVnd)) {
        return {
            problem: "Số tiền phải là bội số của 1.000 đ, tối đa 100.000.000 đ",
        }
    }
    if (typeof channel !== "string" || !Object.hasOwn(CHANNELS, channel)) {
        return { problem: "Chưa chọn kênh nhận" }
    }
    const code = typeof transactionCode === "string" ? transactionCode.trim() : ""
    if (code.length < 3 || code.length > 100) {
        return { problem: "Mã giao dịch cần từ 3 đến 100 ký tự" }
    }
    const text = typeof note === "string" ? note.trim() : ""
    if (text.length > 500) return { problem: "Ghi chú tối đa 500 ký tự" }
    return {
        value: { accountId, amountVnd, channel, transactionCode: code, note: text },
    }
}

function checkGift(raw: unknown): GiftItem | null {
    const { id, type, count, bound } = asFields(raw)
    const isValid =
        isWhole(id, 1, 2_000_000_000) &&
        (type === ITEM_TYPE || type === EQUIPMENT_TYPE) &&
        isWhole(count, 1, 9_999)
    return isValid ? { id, type, count, bound: bound !== false } : null
}

export function checkMilestone(raw: unknown): Checked<Milestone> {
    const fields = asFields(raw)
    const { coin_needed, money, gold } = fields
    const name = typeof fields.name === "string" ? fields.name.trim() : ""
    if (!isWhole(coin_needed, 1, 1_000_000_000)) {
        return { problem: "Số coin cần đổi phải là số nguyên lớn hơn 0" }
    }
    if (!name || name.length > 100) {
        return { problem: "Tên mốc cần từ 1 đến 100 ký tự" }
    }
    if (!isWhole(money, 0, 1_000_000_000) || !isWhole(gold, 0, 1_000_000)) {
        return { problem: "Bạc tối đa 1 tỷ, vàng tối đa 1 triệu" }
    }
    const rows = Array.isArray(fields.items) ? fields.items : []
    const items = rows.map(checkGift).filter(gift => gift !== null)
    if (items.length !== rows.length || items.length > 10) {
        return { problem: "Vật phẩm chưa đúng, hoặc nhiều hơn 10 loại" }
    }
    const isEnabled = fields.is_enabled === true
    if (isEnabled && money === 0 && gold === 0 && items.length === 0) {
        return { problem: "Mốc chưa có quà nên chưa bật được" }
    }
    return {
        value: { coin_needed, name, money, gold, items, is_enabled: isEnabled },
    }
}

function checkTime(value: unknown): string | null | undefined {
    if (value === null || value === undefined || value === "") return null
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
        return undefined
    }
    return new Date(value).toISOString()
}

export function checkGood(raw: unknown): Checked<Good> {
    const fields = asFields(raw)
    const { price, account_limit, sort_order } = fields
    const gift = checkGift({
        id: fields.template_id,
        type: fields.item_type,
        count: fields.stack_count,
        bound: fields.is_bound,
    })
    if (!gift || gift.count > 999) {
        return { problem: "Mã vật phẩm hoặc số lượng chưa đúng (tối đa 999)" }
    }
    if (!isWhole(price, 1, 1_000_000_000)) {
        return { problem: "Giá phải là số nguyên lớn hơn 0" }
    }
    if (!isWhole(account_limit, 0, 1_000_000) || !isWhole(sort_order, -1_000, 1_000_000)) {
        return { problem: "Giới hạn mua hoặc thứ tự chưa đúng" }
    }
    const startsAt = checkTime(fields.starts_at)
    const endsAt = checkTime(fields.ends_at)
    if (startsAt === undefined || endsAt === undefined) {
        return { problem: "Thời gian bán chưa đúng" }
    }
    if (startsAt && endsAt && endsAt <= startsAt) {
        return { problem: "Giờ kết thúc phải sau giờ bắt đầu" }
    }
    return {
        value: {
            template_id: gift.id,
            item_type: gift.type,
            stack_count: gift.count,
            is_bound: gift.bound,
            price,
            account_limit,
            starts_at: startsAt,
            ends_at: endsAt,
            sort_order,
            is_enabled: fields.is_enabled === true,
        },
    }
}

const VIETNAM_OFFSET = "+07:00"

/** The value of a datetime-local field, read as Vietnam time. */
export function fromVietnamInput(value: string): string | null {
    return value ? new Date(`${value}:00${VIETNAM_OFFSET}`).toISOString() : null
}

export function toVietnamInput(value: string | null): string {
    if (!value) return ""
    const sevenHours = 7 * 60 * 60 * 1000
    return new Date(Date.parse(value) + sevenHours).toISOString().slice(0, 16)
}
