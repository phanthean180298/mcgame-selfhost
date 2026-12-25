/** Shared addresses, alerts and warning mails. No imports, so `node --test` can load this file directly. */

export type AlertKind = "shared_address" | "bot"
export type AlertStatus = "new" | "ignored" | "handled"
export type RuleKind = "pass" | "block"

export type AddressRule = {
    id: number
    reason: string
    until: string | null
    by: string
}

export type AddressRow = {
    address: string
    accounts_day: number
    accounts_week: number
    last_login: string | null
    is_public: boolean
    passed: AddressRule | null
    blocked: AddressRule | null
    total: number
}

export type AddressAccount = {
    account_id: string
    username: string
    is_banned: boolean
    characters: { id: number; name: string }[]
    logins: number
    first_login: string
    last_login: string
}

export type Evidence = {
    count?: number
    hours?: number
    online_minutes?: number
    steady_minutes?: number
    method?: string
    pause_ms?: number
    steady_share?: number
    crew_minutes?: number
    crew_size?: number
}

export type AlertRow = {
    id: number
    kind: AlertKind
    status: AlertStatus
    score: number
    evidence: Evidence
    address: string | null
    account_id: string | null
    people: { account: string; id: number | null; name: string | null }[]
    created_at: string
    last_seen: string
    note: string | null
    decided_by: string | null
    decided_at: string | null
    mails: number
    total: number
}

export type MailRule = {
    kind: AlertKind
    is_enabled: boolean
    subject: string
    body: string
    record_until: string | null
}

export const KIND_LABELS: Record<AlertKind, string> = {
    shared_address: "Nhiều tài khoản cùng IP",
    bot: "Nghi dùng công cụ",
}

export const STATUS_LABELS: Record<AlertStatus, string> = {
    new: "Mới",
    ignored: "Bỏ qua",
    handled: "Đã xử lý",
}

export const WATCH_REFUSALS: Record<string, string> = {
    invalid: "Thông tin chưa đúng. Cần có lý do, tối đa 300 ký tự.",
    invalid_address: "Đây không phải một địa chỉ IP.",
    own_address:
        "Đây là địa chỉ nội bộ của máy chủ. Khóa nó sẽ chặn tất cả người chơi.",
    invalid_time: "Khóa IP phải có hạn, từ 1 giờ đến 30 ngày.",
    gone: "Mục này đã được gỡ trước đó.",
    stale: "Cảnh báo này đã có người xử lý.",
    invalid_mail:
        "Tiêu đề cần 1 đến 50 ký tự, nội dung 1 đến 450 ký tự, không dùng ký tự < > { } ngoài {ten}.",
}

export const PAGE_SIZE = 50
export const MAX_NOTE = 300
export const MAX_BLOCK_HOURS = 720
const MAX_SUBJECT = 50
const MAX_BODY = 450
const NAME_MARK = "{ten}"

export function isKind(value: unknown): value is AlertKind {
    return value === "shared_address" || value === "bot"
}

export function isStatus(value: unknown): value is AlertStatus {
    return value === "new" || value === "ignored" || value === "handled"
}

/** What may be typed into the search box: the start of an IPv4 or IPv6 address. */
export function isAddressStart(text: string): boolean {
    return /^[0-9a-f.:]{0,45}$/i.test(text)
}

export function parsePage(value: string | null): number {
    const page = Number(value ?? 0)
    return Number.isSafeInteger(page) && page >= 0 && page <= 10_000 ? page : 0
}

export function parseRule(body: Record<string, unknown> | null): {
    address: string
    kind: RuleKind
    hours: number | null
    reason: string
} | null {
    const { address, kind, hours, reason } = body ?? {}
    if (typeof address !== "string" || typeof reason !== "string") return null
    if (kind !== "pass" && kind !== "block") return null
    if (hours !== null && !Number.isSafeInteger(hours)) return null
    if (!address.trim() || !reason.trim()) return null
    return {
        address: address.trim(),
        kind,
        hours: hours as number | null,
        reason: reason.trim(),
    }
}

export function mailProblem(
    rule: Pick<MailRule, "subject" | "body">
): string | null {
    const subject = rule.subject.trim()
    const body = rule.body.trim()
    const isLong = (text: string, most: number) => [...text].length > most
    const isBroken =
        !subject ||
        !body ||
        isLong(subject, MAX_SUBJECT) ||
        isLong(body, MAX_BODY) ||
        /[{}<>]/.test(subject) ||
        /[{}<>]/.test(body.replaceAll(NAME_MARK, ""))
    return isBroken ? WATCH_REFUSALS.invalid_mail : null
}

export function duration(minutes: number): string {
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return [hours ? `${hours} giờ` : "", rest || !hours ? `${rest} phút` : ""]
        .filter(Boolean)
        .join(" ")
}

/** The evidence of one alert as short sentences. */
export function describeEvidence(kind: AlertKind, found: Evidence): string[] {
    if (kind === "shared_address") {
        return [
            `${found.count ?? 0} tài khoản đăng nhập trong ${found.hours ?? 24} giờ`,
        ]
    }
    const lines: string[] = []
    if (found.steady_minutes) {
        const pause = ((found.pause_ms ?? 0) / 1000).toLocaleString("vi-VN", {
            maximumFractionDigits: 2,
        })
        const share = Math.round((found.steady_share ?? 0) * 100)
        lines.push(
            `Nhịp lệnh đều trong ${duration(found.steady_minutes)}: lệnh ${found.method ?? "?"}, cách nhau ${pause} giây, ${share}% số lần gần như bằng nhau`
        )
    }
    if (found.crew_minutes) {
        lines.push(
            `${found.crew_size ?? 0} tài khoản cùng IP làm cùng việc trong ${duration(found.crew_minutes)}`
        )
    }
    lines.push(`Chơi liên tục ${duration(found.online_minutes ?? 0)}`)
    return lines
}

/** Why mails of one kind do or do not go out now. */
export function mailState(rule: MailRule, now: Date): string {
    if (!rule.is_enabled) return "Đang tắt, chỉ ghi cảnh báo"
    if (!rule.record_until) {
        return "Đã bật. Máy chủ sẽ chỉ ghi trong tuần đầu, sau đó mới gửi"
    }
    const until = new Date(rule.record_until)
    if (until > now) {
        const day = until.toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
        })
        return `Đã bật. Tuần đầu chỉ ghi, bắt đầu gửi từ ${day}`
    }
    return "Đang gửi, mỗi người tối đa một thư trong 24 giờ"
}
