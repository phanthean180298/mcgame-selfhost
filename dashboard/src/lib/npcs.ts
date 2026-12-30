/** When the people of the events stand on their maps. Same rules as npcplan in the game server. */
import { clockText, dayNumber, type EventRow, sessionsOf } from "./events.ts"
import {
    describeWeek,
    isInWeek,
    type NpcSlot,
    type NpcSpot,
    readSlots,
} from "./npc-week.ts"

export type NpcMode =
    "data" | "event" | "hours" | "week" | "dates" | "always" | "off"

export type NpcPlan = {
    mode: NpcMode
    event_code: string | null
    lead_minutes: number
    stay_minutes: number
    open_minute: number
    length_minutes: number
    from_date: string | null
    until_date: string | null
    is_random: boolean
    slots: NpcSlot[]
}

export type NpcRow = NpcPlan & {
    npc_id: number
    name: string
    map_id: number
    map_name: string
    x: number
    y: number
    original: string
    note: string
    spots: NpcSpot[]
    map_width: number
    map_height: number
    map_spots: string
}

export const MODE_NAMES: Readonly<Record<NpcMode, string>> = {
    event: "Theo sự kiện",
    hours: "Theo giờ mỗi ngày",
    week: "Theo lịch tuần",
    dates: "Theo ngày",
    always: "Luôn hiện",
    off: "Ẩn",
    data: "Theo dữ liệu gốc",
}

export const NPC_REFUSALS: Readonly<Record<string, string>> = {
    not_found: "Không tìm thấy NPC này",
    invalid: "Cài đặt chưa đúng",
    one_map: "Vị trí chỉ chọn được cho từng NPC một",
    outside: "Có vị trí nằm ngoài bản đồ",
}

export const MAX_NPCS = 100
const MINUTE = 60_000
const ZONE_SHIFT = 7 * 60 * MINUTE
const DAY_MINUTES = 1440
const LAST_MINUTE = 1439
const DATE = /^\d{4}-\d{2}-\d{2}$/
const DAYS = ["chủ nhật", "thứ 2", "thứ 3", "thứ 4", "thứ 5", "thứ 6", "thứ 7"]

type Range = [number, number]

function rangeOf(text: string | undefined, all: Range): Range {
    const found = /^\s*(\d+)-(\d+)\s*$/.exec(text ?? "")
    return found ? [Number(found[1]), Number(found[2])] : all
}

function momentOf(text: string): number {
    const parts = text.split("/").map(Number)
    if (parts.length !== 6 || parts.some(Number.isNaN)) return NaN
    const [year, month, day, hour, minute, second] = parts
    return Date.UTC(year, month - 1, day, hour, minute, second) - ZONE_SHIFT
}

function datesOf(original: string): Range | null {
    if (!original.startsWith("new|")) return null
    const [start, end] = original.split("|")[1].split("-").map(momentOf)
    return start <= end ? [start, end] : null
}

function dateText(moment: number): string {
    const [year, month, day] = new Date(moment + ZONE_SHIFT)
        .toISOString()
        .slice(0, 10)
        .split("-")
    return `${day}/${month}/${year}`
}

export function describeOriginal(original: string): string {
    if (!original) return "Luôn hiện"
    const dates = datesOf(original)
    if (dates) return `${dateText(dates[0])} đến ${dateText(dates[1])}`
    const fields = original.split("|")
    const [hours, days, dayOfMonth, months] = [
        rangeOf(fields[0], [0, 23]),
        rangeOf(fields[1], [0, 6]),
        rangeOf(fields[2], [1, 31]),
        rangeOf(fields[3], [0, 11]),
    ]
    const parts = [
        hours[0] > 0 || hours[1] < 23 ? `${hours[0]} đến ${hours[1]} giờ` : "",
        days[0] > 0 || days[1] < 6
            ? [...new Set([DAYS[days[0]], DAYS[days[1]]])].join(" đến ")
            : "",
        dayOfMonth[0] > 1 || dayOfMonth[1] < 31
            ? `ngày ${dayOfMonth[0]} đến ${dayOfMonth[1]}`
            : "",
        months[0] > 0 || months[1] < 11
            ? `tháng ${months[0] + 1} đến ${months[1] + 1}`
            : "",
        fields[4] && fields[4] !== "0" ? `sự kiện ${fields[4]}` : "",
    ].filter(Boolean)
    return parts.join(", ") || "Luôn hiện"
}

function isOriginalShown(original: string, now: number): boolean {
    const dates = datesOf(original)
    if (dates) return dates[0] <= now && now <= dates[1]
    const fields = original.split("|")
    if (fields.length < 4) return true
    const local = new Date(now + ZONE_SHIFT)
    const values = [
        local.getUTCHours(),
        local.getUTCDay(),
        local.getUTCDate(),
        local.getUTCMonth(),
    ]
    return values.every((value, at) => {
        const [low, high] = rangeOf(fields[at], [0, 99])
        return low <= value && value <= high
    })
}

/** The people of an event stay until midnight of its day at the latest. */
function isNearEvent(plan: NpcPlan, events: EventRow[], now: number): boolean {
    const event = events.find(one => one.code === plan.event_code)
    if (!event) return false
    const today = dayNumber(now)
    return sessionsOf(event, today, 2).some(session => {
        const isSameDay = dayNumber(session.start) === today
        const stay = isSameDay ? plan.stay_minutes * MINUTE : 0
        return (
            session.start - plan.lead_minutes * MINUTE <= now &&
            now < session.end + stay
        )
    })
}

export function isShown(row: NpcRow, events: EventRow[], now: number): boolean {
    switch (row.mode) {
        case "always":
            return true
        case "off":
            return false
        case "event":
            return isNearEvent(row, events, now)
        case "hours": {
            const minute = Math.floor((now + ZONE_SHIFT) / MINUTE) % DAY_MINUTES
            const since = (minute - row.open_minute + DAY_MINUTES) % DAY_MINUTES
            return since < row.length_minutes
        }
        case "week": {
            const local = new Date(now + ZONE_SHIFT)
            return isInWeek(
                row.slots,
                local.getUTCDay(),
                local.getUTCHours() * 60 + local.getUTCMinutes()
            )
        }
        case "dates": {
            const today = new Date(now + ZONE_SHIFT).toISOString().slice(0, 10)
            return (
                (row.from_date ?? today) <= today &&
                today <= (row.until_date ?? today)
            )
        }
        default:
            return isOriginalShown(row.original, now)
    }
}

function dayText(date: string | null): string {
    return date ? date.split("-").reverse().join("/") : ""
}

export function describeNpc(row: NpcRow, events: EventRow[]): string {
    switch (row.mode) {
        case "event": {
            const event = events.find(one => one.code === row.event_code)
            const stay =
                row.stay_minutes >= LAST_MINUTE
                    ? ", ở lại đến nửa đêm"
                    : row.stay_minutes > 0
                      ? `, ở lại thêm ${row.stay_minutes} phút`
                      : ""
            const lead =
                row.lead_minutes > 0
                    ? `, hiện trước ${row.lead_minutes} phút`
                    : ""
            return `${event?.name ?? row.event_code}${lead}${stay}`
        }
        case "hours":
            return `${clockText(row.open_minute)} đến ${clockText(row.open_minute + row.length_minutes)} mỗi ngày`
        case "week":
            return describeWeek(row.slots)
        case "dates":
            return `${dayText(row.from_date)} đến ${dayText(row.until_date)}`
        case "data":
            return `${MODE_NAMES.data}: ${describeOriginal(row.original)}`
        default:
            return MODE_NAMES[row.mode]
    }
}

function isWhole(value: unknown, min: number, max: number): value is number {
    return (
        Number.isInteger(value) && Number(value) >= min && Number(value) <= max
    )
}

function isDate(value: unknown): value is string {
    return (
        typeof value === "string" &&
        DATE.test(value) &&
        !Number.isNaN(Date.parse(value))
    )
}

export function readNpcIds(raw: unknown): number[] | null {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_NPCS) {
        return null
    }
    return raw.every(id => isWhole(id, 1, 2_000_000_000))
        ? [...new Set(raw as number[])]
        : null
}

/** Keeps only the fields that the chosen mode uses. */
export function checkNpcPlan(
    raw: unknown
): { value: NpcPlan } | { problem: string } {
    const fields = (raw && typeof raw === "object" ? raw : {}) as Record<
        string,
        unknown
    >
    const mode = fields.mode
    if (typeof mode !== "string" || !Object.hasOwn(MODE_NAMES, mode)) {
        return { problem: "Chọn cách hiện" }
    }
    const value: NpcPlan = {
        mode: mode as NpcMode,
        event_code: null,
        lead_minutes: 0,
        stay_minutes: 0,
        open_minute: 0,
        length_minutes: 0,
        from_date: null,
        until_date: null,
        is_random: fields.is_random === true,
        slots: [],
    }
    if (mode === "event") {
        const { event_code, lead_minutes, stay_minutes } = fields
        if (typeof event_code !== "string" || !event_code) {
            return { problem: "Chọn sự kiện" }
        }
        if (
            !isWhole(lead_minutes, 0, LAST_MINUTE) ||
            !isWhole(stay_minutes, 0, LAST_MINUTE)
        ) {
            return { problem: "Số phút từ 0 đến 1439" }
        }
        return { value: { ...value, event_code, lead_minutes, stay_minutes } }
    }
    if (mode === "hours") {
        const { open_minute, length_minutes } = fields
        if (!isWhole(open_minute, 0, LAST_MINUTE)) {
            return { problem: "Giờ hiện chưa đúng, ví dụ 08:00" }
        }
        if (!isWhole(length_minutes, 1, DAY_MINUTES)) {
            return { problem: "Thời gian đứng từ 1 đến 1440 phút" }
        }
        return { value: { ...value, open_minute, length_minutes } }
    }
    if (mode === "week") {
        const slots = readSlots(fields.slots)
        return slots
            ? { value: { ...value, slots } }
            : {
                  problem:
                      "Mỗi khung giờ cần ít nhất một ngày và giờ đúng, ví dụ 19:00",
              }
    }
    if (mode === "dates") {
        const { from_date, until_date } = fields
        if (!isDate(from_date) || !isDate(until_date)) {
            return { problem: "Chọn ngày bắt đầu và ngày kết thúc" }
        }
        if (until_date < from_date) {
            return { problem: "Ngày kết thúc phải sau ngày bắt đầu" }
        }
        return { value: { ...value, from_date, until_date } }
    }
    return { value }
}
