/** Rewards travel by system mail, which can carry only these. */
export const NUMERIC_GIFT_CODE_REWARD_OPTIONS = [
    {
        value: "silver",
        label: "Silver",
        amountLabel: "Silver Amount",
        description: "Send silver (money) by mail.",
    },
    {
        value: "gold",
        label: "Gold",
        amountLabel: "Gold Amount",
        description: "Send gold by mail.",
    },
] as const

export const SPECIAL_GIFT_CODE_REWARD_OPTIONS = [
    {
        value: "item",
        label: "Item",
        amountLabel: "Quantity",
        description: "Send an item by mail.",
    },
] as const

export const GIFT_CODE_REWARD_OPTIONS = [
    ...NUMERIC_GIFT_CODE_REWARD_OPTIONS,
    ...SPECIAL_GIFT_CODE_REWARD_OPTIONS,
] as const

export type NumericGiftCodeRewardType =
    (typeof NUMERIC_GIFT_CODE_REWARD_OPTIONS)[number]["value"]
export type SpecialGiftCodeRewardType =
    (typeof SPECIAL_GIFT_CODE_REWARD_OPTIONS)[number]["value"]
export type GiftCodeRewardType =
    | NumericGiftCodeRewardType
    | SpecialGiftCodeRewardType

const numericRewardTypeSet = new Set<string>(
    NUMERIC_GIFT_CODE_REWARD_OPTIONS.map(option => option.value)
)
const rewardOptionMap = new Map<
    string,
    (typeof GIFT_CODE_REWARD_OPTIONS)[number]
>(GIFT_CODE_REWARD_OPTIONS.map(option => [option.value, option]))

export function isNumericGiftCodeRewardType(
    type: string
): type is NumericGiftCodeRewardType {
    return numericRewardTypeSet.has(type)
}

export function getGiftCodeRewardOption(type: string) {
    return rewardOptionMap.get(type)
}
