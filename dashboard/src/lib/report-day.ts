/** Report days are calendar days in Vietnam (UTC+7, no daylight saving). */
const DAY_MS = 86_400_000
const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/

export function vietnamDay(now: Date): string {
    return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)
}

export function dayRange(day: string): { from: string; to: string } | null {
    if (!DAY_SHAPE.test(day)) return null
    const start = new Date(`${day}T00:00:00+07:00`)
    if (Number.isNaN(start.getTime()) || vietnamDay(start) !== day) return null
    return {
        from: start.toISOString(),
        to: new Date(start.getTime() + DAY_MS).toISOString(),
    }
}
