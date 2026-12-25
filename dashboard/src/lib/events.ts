/** Hours of the timed events. No imports, so `node --test` can load this file directly. Same rules as eventplan in the game server. */

export type EventPlan = {
    days: number[]
    opens: number[]
    length_minutes: number
    every_weeks: number
    first_day: string | null
    from_date: string | null
    until_date: string | null
}

export type EventRow = EventPlan & {
    code: string
    name: string
    is_built: boolean
    live_from: string | null
    stopped_at: string | null
    min_minutes: number
    max_opens: number
    keeps_day: boolean
    note: string
}

export type Boost = {
    id: number
    exp_rate: number
    drop_rate: number
    gold_rate: number
    starts_at: string
    ends_at: string
    note: string
}

export type Session = { code: string; name: string; start: number; end: number }

type Checked<T> = { value: T } | { problem: string }

export const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const
export const MAX_RATE = 10
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const ZONE_SHIFT = 7 * 60 * MINUTE
const LAST_MINUTE = 1439
const DATE = /^\d{4}-\d{2}-\d{2}$/
const CLOCK = /^(\d{1,2}):(\d{2})$/
const MAX_BOOST_DAYS = 31

/** Number of the day in Vietnam, counted from 1 Jan 1970 (a Thursday). */
export function dayNumber(time: number): number {
    return Math.floor((time + ZONE_SHIFT) / DAY)
}

function dateNumber(date: string): number {
    return Date.parse(`${date}T00:00:00Z`) / DAY
}

export function weekday(day: number): number {
    return (day + 4) % 7
}

function weekNumber(day: number): number {
    return Math.floor((day + 3) / 7)
}

function opensOn(plan: EventPlan, day: number): boolean {
    if (!plan.days.includes(weekday(day))) return false
    if (plan.from_date && day < dateNumber(plan.from_date)) return false
    if (plan.until_date && day > dateNumber(plan.until_date)) return false
    if (plan.every_weeks <= 1 || !plan.first_day) return true
    const weeks = weekNumber(day) - weekNumber(dateNumber(plan.first_day))
    return weeks % plan.every_weeks === 0
}

export function sessionsOf(
    row: EventRow,
    firstDay: number,
    days: number
): Session[] {
    if (!row.is_built || row.stopped_at) return []
    const liveFrom = row.live_from ? Date.parse(row.live_from) : 0
    const list: Session[] = []
    for (let day = firstDay; day < firstDay + days; day++) {
        if (!opensOn(row, day)) continue
        for (const open of row.opens) {
            const start = day * DAY - ZONE_SHIFT + open * MINUTE
            if (start < liveFrom) continue
            const end = start + row.length_minutes * MINUTE
            list.push({ code: row.code, name: row.name, start, end })
        }
    }
    return list
}

export function allSessions(
    rows: EventRow[],
    firstDay: number,
    days: number
): Session[] {
    return rows
        .flatMap(row => sessionsOf(row, firstDay, days))
        .sort((a, b) => a.start - b.start || a.end - b.end)
}

/** Names of the other events that are open in the same minutes during the next weeks. */
export function overlapsOf(
    row: EventRow,
    rows: EventRow[],
    firstDay: number,
    days = 28
): string[] {
    const own = sessionsOf(row, firstDay, days)
    return rows
        .filter(other => other.code !== row.code)
        .filter(other =>
            sessionsOf(other, firstDay, days).some(session =>
                own.some(
                    mine =>
                        mine.start < session.end && session.start < mine.end
                )
            )
        )
        .map(other => other.name)
}

export function clockText(minute: number): string {
    const hour = Math.floor(minute / 60) % 24
    return `${String(hour).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`
}

export function parseClocks(text: string): number[] | null {
    const parts = text.split(/[\s,;]+/).filter(Boolean)
    const minutes = parts.map(part => {
        const found = CLOCK.exec(part)
        if (!found) return -1
        const [hour, minute] = [Number(found[1]), Number(found[2])]
        return hour < 24 && minute < 60 ? hour * 60 + minute : -1
    })
    return minutes.includes(-1) ? null : minutes
}

export function describePlan(plan: EventPlan): string {
    if (plan.opens.length === 0) return "Chưa có giờ"
    const days =
        plan.days.length === 7
            ? "Mỗi ngày"
            : [...plan.days]
                  .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
                  .map(day => DAY_NAMES[day])
                  .join(", ")
    const hours = plan.opens
        .map(open => `${clockText(open)}-${clockText(open + plan.length_minutes)}`)
        .join(", ")
    const weeks = plan.every_weeks > 1 ? `, ${plan.every_weeks} tuần một lần` : ""
    return `${days}, ${hours}${weeks}`
}

function asFields(raw: unknown): Record<string, unknown> {
    return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
}

function isWhole(value: unknown, min: number, max: number): value is number {
    return Number.isInteger(value) && Number(value) >= min && Number(value) <= max
}

function wholeList(raw: unknown, max: number): number[] | null {
    if (!Array.isArray(raw) || !raw.every(one => isWhole(one, 0, max))) return null
    return [...new Set(raw as number[])].sort((a, b) => a - b)
}

function readDate(raw: unknown): string | null | undefined {
    if (raw === null || raw === undefined || raw === "") return null
    const isDate =
        typeof raw === "string" && DATE.test(raw) && !Number.isNaN(Date.parse(raw))
    return isDate ? raw : undefined
}

export function checkPlan(
    raw: unknown,
    limits: { min_minutes: number; max_opens: number }
): Checked<EventPlan> {
    const fields = asFields(raw)
    const days = wholeList(fields.days, 6)
    const opens = wholeList(fields.opens, LAST_MINUTE)
    const { length_minutes, every_weeks } = fields
    if (!days?.length) return { problem: "Chọn ít nhất một ngày trong tuần" }
    if (!opens?.length) return { problem: "Giờ mở chưa đúng, ví dụ 14:30" }
    if (opens.length > limits.max_opens) {
        return { problem: `Sự kiện này mở tối đa ${limits.max_opens} lần mỗi ngày` }
    }
    if (!isWhole(length_minutes, limits.min_minutes, LAST_MINUTE)) {
        return { problem: `Sự kiện này cần ít nhất ${limits.min_minutes} phút` }
    }
    const isCut = opens.some(
        (open, at) => open + length_minutes > (opens[at + 1] ?? LAST_MINUTE)
    )
    if (isCut) {
        return { problem: "Mỗi lần mở phải xong trước lần sau và trước nửa đêm" }
    }
    if (!isWhole(every_weeks, 1, 8)) {
        return { problem: "Chu kỳ từ 1 đến 8 tuần" }
    }
    const first = readDate(fields.first_day)
    const from = readDate(fields.from_date)
    const until = readDate(fields.until_date)
    if (first === undefined || from === undefined || until === undefined) {
        return { problem: "Ngày chưa đúng" }
    }
    if (every_weeks > 1 && !first) {
        return { problem: "Chu kỳ nhiều tuần cần một ngày thuộc tuần có sự kiện" }
    }
    if (from && until && until < from) {
        return { problem: "Ngày kết thúc phải sau ngày bắt đầu" }
    }
    return {
        value: {
            days,
            opens,
            length_minutes,
            every_weeks,
            first_day: every_weeks > 1 ? first : null,
            from_date: from,
            until_date: until,
        },
    }
}

export type BoostRequest = Omit<Boost, "id">

function readTime(raw: unknown): number {
    return typeof raw === "string" ? Date.parse(raw) : NaN
}

export function checkBoost(raw: unknown, now: number): Checked<BoostRequest> {
    const fields = asFields(raw)
    const rates = [fields.exp_rate, fields.drop_rate, fields.gold_rate].map(Number)
    if (!rates.every(rate => rate >= 1 && rate <= MAX_RATE)) {
        return { problem: `Hệ số từ 1 đến ${MAX_RATE}` }
    }
    if (rates.every(rate => rate === 1)) {
        return { problem: "Cần ít nhất một hệ số lớn hơn 1" }
    }
    const start = readTime(fields.starts_at)
    const end = readTime(fields.ends_at)
    if (!(end > start) || end <= now) {
        return { problem: "Giờ kết thúc phải sau giờ bắt đầu và sau bây giờ" }
    }
    if (end - start > MAX_BOOST_DAYS * DAY) {
        return { problem: `Tối đa ${MAX_BOOST_DAYS} ngày một lần` }
    }
    const note = typeof fields.note === "string" ? fields.note.trim() : ""
    if (note.length > 200) return { problem: "Ghi chú tối đa 200 ký tự" }
    const [exp_rate, drop_rate, gold_rate] = rates.map(
        rate => Math.round(rate * 100) / 100
    )
    return {
        value: {
            exp_rate,
            drop_rate,
            gold_rate,
            starts_at: new Date(start).toISOString(),
            ends_at: new Date(end).toISOString(),
            note,
        },
    }
}

/** What the database functions answer when they refuse. */
export const EVENT_REFUSALS: Readonly<Record<string, string>> = {
    not_found: "Không tìm thấy sự kiện này",
    not_built: "Sự kiện này chưa làm xong nên chưa bật được",
    invalid: "Giờ hoặc hệ số chưa đúng",
    running: "Sự kiện đang diễn ra. Hãy đợi hết giờ, hoặc tắt sự kiện trước",
    until_midnight:
        "Hôm nay sự kiện đã mở, điểm và phần thưởng còn giữ đến nửa đêm. Hãy đổi vào ngày mai",
    overlap: "Đã có hệ số khác hẹn trong khoảng giờ này",
}
