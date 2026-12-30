/** Hours of a week and chosen places of the people of the events. Same rules as npcplan in the game server. */
import { clockText, DAY_NAMES, parseClocks } from "./events.ts"

export type NpcSlot = { days: number[]; open: number; length: number }
export type NpcSpot = [number, number]
/** A slot while somebody types it. */
export type SlotDraft = { days: number[]; from: string; until: string }

export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0]
export const MAX_SLOTS = 21
export const MAX_SPOTS = 60
/** The secret merchants that take turns, equal to npcplan.Merchants(). */
export const MERCHANTS: readonly number[] = [
    ...Array.from({ length: 20 }, (_, at) => 62 + at),
    85,
    86,
    87,
]
export const MERCHANT_RULES = "merchant_rules"

const DAY_MINUTES = 1440
const FAR = 100_000
const PLACE = /^(\d{1,6})\s*[,x]\s*(\d{1,6})$/
const EVENING: NpcSlot = {
    days: [0, 1, 2, 3, 4, 5, 6],
    open: 1140,
    length: 240,
}

function isWhole(value: unknown, min: number, max: number): value is number {
    return (
        Number.isInteger(value) && Number(value) >= min && Number(value) <= max
    )
}

export function readSlots(raw: unknown): NpcSlot[] | null {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_SLOTS) {
        return null
    }
    const slots: NpcSlot[] = []
    for (const one of raw as unknown[]) {
        const { days, open, length } = (one ?? {}) as Record<string, unknown>
        if (
            !Array.isArray(days) ||
            days.length === 0 ||
            !days.every(day => isWhole(day, 0, 6)) ||
            !isWhole(open, 0, DAY_MINUTES - 1) ||
            !isWhole(length, 1, DAY_MINUTES)
        ) {
            return null
        }
        slots.push({
            days: [...new Set(days as number[])].sort(),
            open,
            length,
        })
    }
    return slots
}

/** Null when it is not a list of places, `[]` for none. */
export function readSpots(raw: unknown): NpcSpot[] | null {
    if (!Array.isArray(raw) || raw.length > MAX_SPOTS) return null
    return raw.every(
        spot =>
            Array.isArray(spot) &&
            spot.length === 2 &&
            spot.every(value => isWhole(value, 0, FAR))
    )
        ? (raw as NpcSpot[])
        : null
}

/** The slot belongs to the day it opens on, so it may end on the next one. */
export function isInWeek(
    slots: NpcSlot[],
    day: number,
    minute: number
): boolean {
    return slots.some(slot => {
        const since = (minute - slot.open + DAY_MINUTES) % DAY_MINUTES
        const opened = minute < slot.open ? (day + 6) % 7 : day
        return since < slot.length && slot.days.includes(opened)
    })
}

export function describeWeek(slots: NpcSlot[]): string {
    return slots
        .map(slot => {
            const days =
                slot.days.length === 7
                    ? "Mỗi ngày"
                    : WEEK_DAYS.filter(day => slot.days.includes(day))
                          .map(day => DAY_NAMES[day])
                          .join(", ")
            return `${days} ${clockText(slot.open)} đến ${clockText(slot.open + slot.length)}`
        })
        .join("; ")
}

export function draftsOf(slots: NpcSlot[]): SlotDraft[] {
    return (slots.length > 0 ? slots : [EVENING]).map(slot => ({
        days: slot.days,
        from: clockText(slot.open),
        until: clockText(slot.open + slot.length),
    }))
}

/** The same start and end is a whole day. A clock that is not right gives a slot that `readSlots` refuses. */
export function slotsOf(drafts: SlotDraft[]): NpcSlot[] {
    return drafts.map(({ days, from, until }) => {
        const [open, end] = [parseClocks(from), parseClocks(until)]
        if (open?.length !== 1 || end?.length !== 1) {
            return { days, open: -1, length: 0 }
        }
        const length = (end[0] - open[0] + DAY_MINUTES) % DAY_MINUTES
        return { days, open: open[0], length: length || DAY_MINUTES }
    })
}

export function spotsOfMap(text: string): NpcSpot[] {
    return text.split("|").flatMap(pair => {
        const spot = parseSpot(pair)
        return spot ? [spot] : []
    })
}

export function parseSpot(text: string): NpcSpot | null {
    const found = PLACE.exec(text.trim())
    return found ? [Number(found[1]), Number(found[2])] : null
}

export function toggleSpot(spots: NpcSpot[], spot: NpcSpot): NpcSpot[] {
    const others = spots.filter(([x, y]) => x !== spot[0] || y !== spot[1])
    return others.length < spots.length ? others : [...spots, spot]
}
