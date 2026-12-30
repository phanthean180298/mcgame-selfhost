/** Reward sets found on the web. They start switched off; a set that is on can fill a mail or a gift code. */

import type { BagRow } from "./bag-contents"

export type GiftSetReward = {
    name: string
    type: "item" | "gear" | "pet" | "medal" | "title" | "other"
    id: number | null
    count: number
    rate?: number
    note?: string
}

export type GiftSet = {
    key: string
    group: string
    title: string
    source: string
    date: string
    note: string
    confidence: "high" | "medium" | "low"
    rewards: GiftSetReward[]
    /** The item of the game whose contents the set describes. */
    bag?: number
    /** The source gave it for real money. */
    paid?: boolean
}

export const GIFT_SET_GROUPS: Readonly<Record<string, string>> = {
    milestone: "Mốc và đặc quyền",
    signin: "Báo danh",
    ranking: "Xếp hạng",
    season: "Theo mùa",
    boss: "Boss",
    wish: "Ước nguyện",
    soul: "Xủ quẻ",
    chest: "Rương và hộp",
    code: "Mã quà",
    other: "Khác",
}

export const CONFIDENCE_LABELS: Readonly<Record<GiftSet["confidence"], string>> =
    {
        high: "Đọc thẳng trên trang nguồn",
        medium: "Trang nguồn ghi thiếu",
        low: "Chỉ được nhắc qua",
    }

/** Only things and equipment can travel in a mail. */
export function canSend(reward: GiftSetReward): boolean {
    return (
        reward.id !== null &&
        reward.count > 0 &&
        reward.rate === undefined &&
        (reward.type === "item" || reward.type === "gear")
    )
}

export function missingFrom(set: GiftSet): GiftSetReward[] {
    return set.rewards.filter(reward => reward.id === null)
}

const BAG_TYPES = { item: 29, gear: 19, pet: 12 } as const

/** The contents a bag would have by the source. Every row always comes out, for the sources give no odds here. */
export function bagRowsOf(set: GiftSet): { row: BagRow; name: string }[] {
    return set.rewards.flatMap(reward => {
        const isKnown = reward.type in BAG_TYPES && reward.rate === undefined
        if (!isKnown || reward.id === null) return []
        const row: BagRow = {
            type: BAG_TYPES[reward.type as keyof typeof BAG_TYPES],
            award_id: reward.id,
            count: reward.count,
            rate: 1,
            quality: 0,
            pre_name_type: 0,
            payload: { guaranteed: true },
        }
        return [{ row, name: reward.name }]
    })
}

/** The things of a set as gifts of a mail. What our data lacks, and what has odds, is left out. */
export function giftsOf(
    set: GiftSet
): { table: 29 | 19; id: number; name: string; count: number }[] {
    return set.rewards.filter(canSend).map(reward => ({
        table: reward.type === "gear" ? 19 : 29,
        id: reward.id ?? 0,
        name: reward.name,
        count: reward.count,
    }))
}
