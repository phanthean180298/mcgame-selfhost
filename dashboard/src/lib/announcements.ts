/** Announcements in the game. No imports, so `node --test` can load this file directly. */

export type AnnouncementKind = "middle" | "chat" | "login"

export type Announcement = {
    id: number
    kind: AnnouncementKind
    body: string
    status: "waiting" | "done" | "missed" | "cancelled"
    send_at: string
    every_minutes: number | null
    until: string | null
    created_by: string
    created_at: string
    cancelled_by: string | null
    cancelled_at: string | null
    sends: number
    unsure: number
    last_sent: string | null
    last_reached: number | null
    total: number
}

export type AnnouncementRequest = {
    kind: AnnouncementKind
    body: string
    send_at: string | null
    every_minutes: number | null
    until: string | null
}

export const KIND_LABELS: Record<AnnouncementKind, string> = {
    middle: "Chạy giữa màn hình",
    chat: "Khung chat",
    login: "Lúc đăng nhập",
}

export const MAX_BODY = 200
export const LEAST_REPEAT_MINUTES = 5
export const HISTORY_SIZE = 50

export const ANNOUNCEMENT_REFUSALS: Readonly<Record<string, string>> = {
    invalid_text: `Nội dung cần 1 đến ${MAX_BODY} ký tự trên một dòng, không dùng < > & và [@`,
    invalid_time:
        "Giờ chưa đúng. Lặp lại từ 5 phút đến 7 ngày một lần; giờ kết thúc phải sau giờ gửi; tối đa 90 ngày.",
    gone: "Thông báo này đã gửi xong hoặc đã hủy.",
}

/** The original client reads texts as HTML and `[@` as a link, so neither may be typed. */
export function textProblem(text: string): string | null {
    const body = text.trim()
    const isWrong =
        !body ||
        [...body].length > MAX_BODY ||
        /[<>&\p{Cc}]/u.test(body) ||
        body.includes("[@")
    return isWrong ? ANNOUNCEMENT_REFUSALS.invalid_text : null
}

function isTimeOrNull(value: unknown): value is string | null {
    return (
        value === null ||
        (typeof value === "string" && !Number.isNaN(Date.parse(value)))
    )
}

export function parseAnnouncement(
    body: Record<string, unknown> | null
): AnnouncementRequest | null {
    const { kind, body: text, send_at, every_minutes, until } = body ?? {}
    if (kind !== "middle" && kind !== "chat" && kind !== "login") return null
    if (typeof text !== "string") return null
    if (!isTimeOrNull(send_at) || !isTimeOrNull(until)) return null
    if (every_minutes !== null && !Number.isSafeInteger(every_minutes)) {
        return null
    }
    return {
        kind,
        body: text.trim(),
        send_at,
        every_minutes: every_minutes as number | null,
        until,
    }
}

/** What happened to one announcement, in words that promise no more than the server confirmed. */
export function describeState(row: Announcement, now: Date): string {
    if (row.status === "cancelled") return "Đã hủy"
    if (row.status === "missed") {
        return "Không gửi, vì máy chủ tắt quá 10 phút lúc tới giờ"
    }
    if (row.kind === "login") {
        if (row.status === "done") return "Đã hết hạn"
        return new Date(row.send_at) > now ? "Chờ tới giờ" : "Đang hiện"
    }
    if (row.unsure > 0) {
        return `Máy chủ dừng giữa lúc gửi ${row.unsure} lần, không chắc đã tới`
    }
    if (row.status === "done") return "Đã gửi"
    return row.sends > 0 ? "Đang lặp lại" : "Chờ gửi"
}
