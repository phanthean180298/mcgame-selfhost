/** The log of sent gifts, one line for each batch of mails. */

export type SentGift = {
    money: number
    gold: number
    item: number | null
    type: number | null
    count: number | null
    name: string | null
}

export type GiftSend = {
    batch: string
    subject: string
    created_by: string
    created_at: string
    is_everyone: boolean
    recipients: number[] | null
    gifts: SentGift[]
    sent: number
    claimed: number
    waiting: number
    is_finished: boolean
    recalled_at: string | null
    recalled_by: string | null
    total: number
}

const text = (value: number) => value.toLocaleString("vi-VN")

export function giftText(gifts: SentGift[]): string {
    const parts = gifts.flatMap(gift => [
        ...(gift.money > 0 ? [`${text(gift.money)} bạc`] : []),
        ...(gift.gold > 0 ? [`${text(gift.gold)} vàng`] : []),
        ...(gift.item
            ? [`${gift.name ?? `mã ${gift.item}`} x${text(gift.count ?? 1)}`]
            : []),
    ])
    return parts.join(", ") || "Chỉ có chữ"
}

export function sendState(send: GiftSend): string {
    if (send.recalled_at) return `Đã thu hồi (${send.recalled_by})`
    return send.is_finished ? "Gửi xong" : "Đang gửi"
}

/** A send that is still running can be stopped even before its first mail went out. */
export function canRecall(send: GiftSend): boolean {
    return !send.recalled_at && (send.waiting > 0 || !send.is_finished)
}
