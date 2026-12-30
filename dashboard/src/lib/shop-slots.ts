/** Goods of the shops as the server charges them (internal/application/shop). No imports, so tests can load it. */

export type SlotState = {
    money: number
    gold: number
    point: number
    p_type1: number
    p_num1: number
    p_type2: number
    p_num2: number
    gt: number
    st: number
    closed: boolean
}

export type ShopGood = {
    id: number
    type: number
    item_id: number
    name: string | null
    quality: number
    own_silver: number | null
    own_gold: number | null
    resell: number | null
    version: number
    state: SlotState
}

export type ShopSummary = {
    id: number
    npcs: string[]
    goods: number
    closed: number
    hidden: number
}

export type PriceKind = "own" | "silver" | "gold" | "points"
export type Price = {
    kind: PriceKind
    amount: number
    currency: number
    secondCurrency: number
    secondAmount: number
}

export const VIP_SHOP = 99
export const HIDDEN_MARK = 5
export const EQUIPMENT_TYPE = 19
const MAX_PRICE = 1_000_000_000_000

export const PRICE_KIND_LABELS: Record<PriceKind, string> = {
    own: "Theo giá gốc của vật phẩm",
    silver: "Bạc",
    gold: "Vàng",
    points: "Điểm",
}

export const MARK_LABELS: Record<number, string> = {
    0: "Không nhãn",
    1: "Hot",
    2: "Sale",
    3: "Giới hạn",
    4: "New",
    5: "Ẩn khỏi danh sách",
}

/** Shops the players open from the big shop window, in the order of its tabs. */
export const BIG_SHOPS: readonly (readonly [number, string])[] = [
    [67, "Pet"],
    [65, "Quý"],
    [66, "Nguyên liệu"],
    [36, "Bảo thạch"],
    [35, "Sách"],
    [81, "Skill"],
    [70, "Điểm"],
    [88, "Thời trang"],
    [89, "Vật phẩm bay"],
    [VIP_SHOP, "Shop VIP"],
]

/** Shops no person in the game keeps. Their names in the data are Chinese. */
const OTHER_SHOPS: Record<number, string> = {
    [-1]: "Không thuộc shop nào",
    0: "Không thuộc shop nào (0)",
    13: "Sự kiện Tết",
    16: "Sự kiện mùa hè",
    54: "Trang sức thành Tinh Linh",
    62: "Pet thành Pompeii",
    82: "Đồ hái lượm",
    98: "Điểm đấu pet",
    102: "Mê trận",
    111: "Sự kiện Lao Động",
    115: "PK pet",
    121: "Sự kiện Năm Mới",
    126: "Ngôi Sao Phép Thuật 2020",
    131: "Sự kiện giao thừa",
    136: "Hoang Thú Tranh Hùng (đấu pet thường)",
}

export function shopName(shop: Pick<ShopSummary, "id" | "npcs">): string {
    const tab = BIG_SHOPS.find(([id]) => id === shop.id)
    if (tab) return tab[1]
    return shop.npcs.join(", ") || OTHER_SHOPS[shop.id] || `Shop ${shop.id}`
}

export function priceOf(state: SlotState): Price {
    const second = {
        secondCurrency: state.p_type2,
        secondAmount: state.p_num2,
    }
    if (state.p_type1 > 0) {
        return {
            kind: "points",
            amount: state.p_num1,
            currency: state.p_type1,
            ...second,
        }
    }
    const kind = state.gold > 0 ? "gold" : state.money > 0 ? "silver" : "own"
    return { kind, amount: state.gold || state.money, currency: 0, ...second }
}

/** The columns a price is made of. The others are set to 0, so no old price stays behind. */
export function withPrice(state: SlotState, price: Price): SlotState {
    const isPoints = price.kind === "points"
    const hasSecond = isPoints && price.secondCurrency > 0
    return {
        ...state,
        money: price.kind === "silver" ? price.amount : 0,
        gold: price.kind === "gold" ? price.amount : 0,
        point: 0,
        p_type1: isPoints ? price.currency : 0,
        p_num1: isPoints ? price.amount : 0,
        p_type2: hasSecond ? price.secondCurrency : 0,
        p_num2: hasSecond ? price.secondAmount : 0,
    }
}

export function discounted(amount: number, percent: number): number {
    const kept = 100 - Math.min(99, Math.max(0, percent))
    return amount > 0 ? Math.max(1, Math.round((amount * kept) / 100)) : 0
}

export function priceText(
    good: ShopGood,
    state: SlotState,
    currencyName: (id: number) => string
): string {
    const number = (value: number) => value.toLocaleString("vi-VN")
    const { kind, amount, currency, secondCurrency, secondAmount } =
        priceOf(state)
    const parts: string[] = []
    if (kind === "points" && amount > 0) {
        parts.push(`${number(amount)} ${currencyName(currency)}`)
    }
    if (kind === "silver") parts.push(`${number(amount)} bạc`)
    if (kind === "gold") parts.push(`${number(amount)} vàng`)
    if (kind === "own" && good.own_gold) {
        parts.push(`${number(good.own_gold)} vàng (giá gốc)`)
    } else if (kind === "own" && good.own_silver) {
        parts.push(`${number(good.own_silver)} bạc (giá gốc)`)
    }
    if (secondCurrency > 0 && secondAmount > 0) {
        parts.push(`${number(secondAmount)} ${currencyName(secondCurrency)}`)
    }
    return parts.join(" + ") || "Chưa có giá, không bán được"
}

/** Why a price cannot be saved, or null. */
export function priceProblem(
    good: Pick<ShopGood, "type" | "own_gold" | "own_silver">,
    shop: number,
    price: Price
): string | null {
    const isAmount = (value: number) =>
        Number.isSafeInteger(value) && value > 0 && value <= MAX_PRICE
    if (shop === VIP_SHOP && price.kind !== "gold") {
        return "Shop VIP chỉ bán bằng vàng không khóa."
    }
    if (price.kind === "own") {
        return good.type !== EQUIPMENT_TYPE && (good.own_gold || good.own_silver)
            ? null
            : "Món này không có giá gốc, hãy chọn loại tiền khác."
    }
    if (price.kind === "points" && price.currency <= 0) {
        return "Hãy chọn loại điểm."
    }
    const hasSecond = price.kind === "points" && price.secondCurrency > 0
    if (hasSecond && !isAmount(price.secondAmount)) {
        return "Loại điểm thứ hai phải có giá lớn hơn 0."
    }
    const isPaidBySecond = hasSecond && price.amount === 0
    return isAmount(price.amount) || isPaidBySecond
        ? null
        : "Giá phải lớn hơn 0."
}

/** Things worth knowing before a price is saved. They do not stop the save. */
export function priceWarnings(good: ShopGood, next: SlotState): string[] {
    const { kind, amount } = priceOf(next)
    const silver =
        kind === "silver"
            ? amount
            : kind === "own" && !good.own_gold
              ? (good.own_silver ?? 0)
              : 0
    const resell = good.resell ?? 0
    if (silver <= 0 || silver >= resell) return []
    return [
        `Giá mua thấp hơn giá cửa hàng thu lại (${resell.toLocaleString("vi-VN")} bạc). Khi giá này còn bán, máy chủ tự hạ giá thu lại xuống bằng giá mua nên không lời ngay. Nhưng ai mua để dành sẽ lời khi bạn tăng giá trở lại.`,
    ]
}

export function slotChanges(
    before: SlotState,
    after: SlotState,
    describePrice: (state: SlotState) => string
): string[] {
    const lines: string[] = []
    const [was, is] = [describePrice(before), describePrice(after)]
    if (was !== is) lines.push(`Giá: ${was} đổi thành ${is}`)
    if (before.gt !== after.gt) {
        lines.push(
            after.gt === 1 ? "Chỉ nhận tiền không khóa" : "Nhận cả tiền khóa"
        )
    }
    if (before.st !== after.st) {
        const label = (mark: number) => MARK_LABELS[mark] ?? `Nhãn ${mark}`
        lines.push(`Nhãn: ${label(before.st)} đổi thành ${label(after.st)}`)
    }
    if (before.closed !== after.closed) {
        lines.push(after.closed ? "Ngừng bán" : "Bán lại")
    }
    return lines.length > 0 ? lines : ["Đổi số liệu không ảnh hưởng tới giá"]
}

const NUMBER_KEYS = [
    "money",
    "gold",
    "point",
    "p_type1",
    "p_num1",
    "p_type2",
    "p_num2",
    "gt",
    "st",
] as const

export function parseSlot(value: unknown): SlotState | null {
    if (typeof value !== "object" || value === null) return null
    const raw = value as Record<string, unknown>
    const isWhole = (key: string) => Number.isSafeInteger(raw[key])
    if (!NUMBER_KEYS.every(isWhole) || typeof raw.closed !== "boolean") {
        return null
    }
    const numbers = NUMBER_KEYS.map(key => [key, raw[key]])
    return { ...Object.fromEntries(numbers), closed: raw.closed } as SlotState
}
