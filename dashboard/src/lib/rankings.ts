/** Ranking boards, results kept at one moment and rewards. No imports, so tests can load this file. */

export type Category = "exp" | "money" | "pop" | "achPoint"

export const CATEGORIES: Record<Category, string> = {
    exp: "Cấp độ",
    money: "Bạc",
    pop: "Độ hảo cảm",
    achPoint: "Điểm thành tựu",
}

export type BoardRow = {
    character_id: number
    name: string
    guild: string
    value: number
}

export type HiddenRow = {
    character_id: number
    name: string
    reason: string
    hidden_by: string
    hidden_at: string
}

export type Tier = {
    first: number
    last: number
    money: number
    gold: number
    item_id: number
    item_type: number
    count: number
    bound: boolean
}

export type RankingSnapshot = {
    id: number
    category: Category
    note: string
    taken_by: string
    taken_at: string
    rewarded_by: string | null
    rewarded_at: string | null
    people: number
    mails: number
}

export type SnapshotPlace = BoardRow & { place: number }

export const BOARD_SIZE = 50
export const MAX_TIERS = 10
const MAX_MONEY = 1_000_000_000
const MAX_GOLD = 1_000_000
const MAX_COUNT = 9_999
const MAX_SUBJECT = 50
const MAX_BODY = 450

export const RANKING_REFUSALS: Readonly<Record<string, string>> = {
    invalid: "Thông tin chưa đúng. Hãy xem lại tiêu đề, nội dung và lý do.",
    invalid_tier:
        "Các hạng nhận quà chưa đúng: hạng 1 đến 50, không chồng nhau, mỗi mức phải có quà.",
    gone: "Không tìm thấy mục này. Hãy tải lại trang.",
    already: "Đợt này đã trao thưởng rồi, không gửi thêm lần nữa.",
    empty_board: "Bảng này đang trống nên không có gì để chụp.",
    unknown_item: "Không có vật phẩm với mã và loại này.",
}

export function isCategory(value: unknown): value is Category {
    return typeof value === "string" && Object.hasOwn(CATEGORIES, value)
}

function isWithin(value: number, least: number, most: number): boolean {
    return Number.isSafeInteger(value) && value >= least && value <= most
}

function isTierRight(tier: Tier, after: number): boolean {
    const hasItem = tier.item_id !== 0
    return (
        isWithin(tier.first, after + 1, BOARD_SIZE) &&
        isWithin(tier.last, tier.first, BOARD_SIZE) &&
        isWithin(tier.money, 0, MAX_MONEY) &&
        isWithin(tier.gold, 0, MAX_GOLD) &&
        (!hasItem ||
            (isWithin(tier.item_id, 1, 2_147_483_647) &&
                isWithin(tier.item_type, 1, 2) &&
                isWithin(tier.count, 1, MAX_COUNT))) &&
        typeof tier.bound === "boolean" &&
        (tier.money > 0 || tier.gold > 0 || hasItem)
    )
}

export function tiersProblem(tiers: readonly Tier[]): string | null {
    const sorted = tiers.toSorted((one, two) => one.first - two.first)
    const isRight =
        sorted.length >= 1 &&
        sorted.length <= MAX_TIERS &&
        sorted.every((tier, at) => isTierRight(tier, sorted[at - 1]?.last ?? 0))
    return isRight ? null : RANKING_REFUSALS.invalid_tier
}

type ItemPart = "item_id" | "item_type" | "count" | "bound"

/** What the database takes: an item only when there is one. */
export function tierForDatabase(
    tier: Tier
): Omit<Tier, ItemPart> & Partial<Pick<Tier, ItemPart>> {
    const { item_id, item_type, count, bound, ...rest } = tier
    return item_id === 0
        ? rest
        : { ...rest, item_id, item_type, count, bound }
}

export function parseReward(body: Record<string, unknown> | null): {
    subject: string
    body: string
    tiers: Tier[]
} | null {
    const { subject, body: text, tiers } = body ?? {}
    if (typeof subject !== "string" || typeof text !== "string") return null
    if (!Array.isArray(tiers)) return null
    if (tiers.some(tier => !tier || typeof tier !== "object")) return null
    const isTextRight = (value: string, most: number) =>
        value.trim() !== "" &&
        [...value.trim()].length <= most &&
        !/[<>{}]/.test(value)
    if (!isTextRight(subject, MAX_SUBJECT) || !isTextRight(text, MAX_BODY)) {
        return null
    }
    return { subject: subject.trim(), body: text.trim(), tiers }
}
