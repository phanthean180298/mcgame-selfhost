/** Things and money that go from one account to another, by trade or by mail. No imports. */

export type TransferItem = {
    id: number
    type: number
    name: string | null
    count: number
}

export type Transfer = {
    way: "trade" | "mail"
    source: number
    at: string
    from_character: number
    from_name: string | null
    from_account: string
    from_username: string | null
    to_character: number
    to_name: string | null
    to_account: string
    to_username: string | null
    money: number
    gold: number
    items: TransferItem[] | null
    pets: number
    is_sale: boolean
    is_same_address: boolean
    total: number
}

export type Giver = {
    account: string
    username: string
    items: number
    pets: number
    money: number
    gold: number
    one_way: boolean
    same: boolean
}

export type Funnel = {
    account_id: string
    username: string
    is_banned: boolean
    characters: { id: number; name: string }[]
    givers: number
    one_way: number
    same_address: number
    transfers: number
    items: number
    pets: number
    money: number
    gold: number
    money_back: number
    gold_back: number
    last_at: string
    giver_list: Giver[]
    total: number
}

export const TRANSFER_DAYS = [1, 7, 30, 90] as const
export const LEAST_GIVERS = [1, 2, 3, 5] as const
export const WAY_LABELS: Readonly<Record<Transfer["way"], string>> = {
    trade: "Giao dịch",
    mail: "Thư",
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function isAccountId(value: string | null): value is string {
    return value !== null && UUID.test(value)
}

/** One of the offered numbers, or the one the page starts with. */
export function pickNumber(
    value: string | null,
    offered: readonly number[],
    start: number
): number {
    return offered.find(one => String(one) === value) ?? start
}

const text = (value: number) => value.toLocaleString("vi-VN")

export function amountText(amount: {
    money: number
    gold: number
    pets: number
    items: number | TransferItem[] | null
}): string {
    const things = Array.isArray(amount.items)
        ? amount.items.map(
              item => `${item.name ?? `mã ${item.id}`} x${text(item.count)}`
          )
        : amount.items
          ? [`${text(amount.items)} món`]
          : []
    return (
        [
            ...things,
            ...(amount.pets > 0 ? [`${text(amount.pets)} pet`] : []),
            ...(amount.money > 0 ? [`${text(amount.money)} bạc`] : []),
            ...(amount.gold > 0 ? [`${text(amount.gold)} vàng`] : []),
        ].join(", ") || "không có gì"
    )
}

/** Why an account is worth a look. It is a hint only: nothing is locked because of it. */
export function funnelSigns(funnel: Funnel): string[] {
    return [
        ...(funnel.same_address > 0
            ? [`${funnel.same_address} tài khoản cho đồ dùng chung IP với tài khoản này`]
            : []),
        ...(funnel.one_way > 0
            ? [`${funnel.one_way} tài khoản chỉ cho, không nhận lại gì`]
            : []),
    ]
}
