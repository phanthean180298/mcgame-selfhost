/** Levels of materials from the manor and the four tool kits, as the server keeps them. No imports, so tests can load it. */

export type KitState = {
    level: number
    seconds: number
    rate: number
    price: number
}

export type GatheringState = {
    weights: number[]
    kits: Record<string, KitState>
}

export const WEIGHT_TOTAL = 10_000
const WEIGHTS_PER_PERCENT = 100
export const PIECES_OF_A_HARVEST = 100
const LEVELS = 6

/** The four kits, by the number of the item. */
export const KIT_NAMES: Record<string, string> = {
    2501: "Sơ Cấp",
    2502: "Trung Cấp",
    2503: "Cao Cấp",
    2504: "Đặc Cấp",
}

export const KIT_FIELDS = [
    { key: "level", label: "Cấp nhân vật", low: 1, high: 200 },
    { key: "seconds", label: "Giây mỗi lần", low: 5, high: 300 },
    { key: "rate", label: "Thành công (%)", low: 1, high: 100 },
    { key: "price", label: "Giá bán (bạc)", low: 0, high: 1_000_000_000 },
] as const satisfies readonly {
    key: keyof KitState
    label: string
    low: number
    high: number
}[]

export const percentOf = (weight: number): number =>
    weight / WEIGHTS_PER_PERCENT
export const weightOf = (percent: number): number =>
    Math.round(percent * WEIGHTS_PER_PERCENT)
export const percentText = (weight: number): string =>
    `${percentOf(weight).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`

const isWhole = (value: unknown, low: number, high: number): value is number =>
    Number.isSafeInteger(value) &&
    (value as number) >= low &&
    (value as number) <= high

/** What is wrong with the numbers, in words for the page, or nothing. */
export function gatheringProblem(state: GatheringState): string | null {
    if (state.weights.some(weight => !isWhole(weight, 0, WEIGHT_TOTAL))) {
        return "Tỉ lệ từng cấp phải từ 0 đến 100%."
    }
    const total = state.weights.reduce((sum, weight) => sum + weight, 0)
    if (total !== WEIGHT_TOTAL) {
        return `Tổng tỉ lệ phải đúng 100%, hiện là ${percentText(total)}.`
    }
    for (const [id, kit] of Object.entries(state.kits)) {
        const wrong = KIT_FIELDS.find(
            ({ key, low, high }) => !isWhole(kit[key], low, high)
        )
        if (wrong) {
            return `${KIT_NAMES[id] ?? id}: ${wrong.label} phải là số nguyên từ ${wrong.low.toLocaleString("vi-VN")} đến ${wrong.high.toLocaleString("vi-VN")}.`
        }
    }
    return null
}

/** The state a request asks for, or nothing when it does not fit. */
export function parseGathering(value: unknown): GatheringState | null {
    const { weights, kits } = (value ?? {}) as Partial<GatheringState>
    if (!Array.isArray(weights) || weights.length !== LEVELS) return null
    if (!kits || typeof kits !== "object" || Array.isArray(kits)) return null
    if (Object.values(kits).some(kit => !kit || typeof kit !== "object")) {
        return null
    }
    const state: GatheringState = {
        weights: [...weights],
        kits: Object.fromEntries(
            Object.entries(kits).map(
                ([id, { level, seconds, rate, price }]) =>
                    [id, { level, seconds, rate, price }] as const
            )
        ),
    }
    return gatheringProblem(state) === null ? state : null
}

/** One line for every number that differs. */
export function gatheringChanges(
    before: GatheringState,
    after: GatheringState
): string[] {
    const levels = after.weights.flatMap((weight, index) => {
        const old = before.weights[index] ?? 0
        return old === weight
            ? []
            : [
                  `Nguyên liệu cấp ${index + 1}: ${percentText(old)} thành ${percentText(weight)}`,
              ]
    })
    const kits = Object.entries(after.kits).flatMap(([id, kit]) =>
        KIT_FIELDS.flatMap(({ key, label }) => {
            const old = before.kits[id]?.[key]
            return old === kit[key]
                ? []
                : [
                      `${KIT_NAMES[id] ?? id}, ${label}: ${(old ?? 0).toLocaleString("vi-VN")} thành ${kit[key].toLocaleString("vi-VN")}`,
                  ]
        })
    )
    return [...levels, ...kits]
}
