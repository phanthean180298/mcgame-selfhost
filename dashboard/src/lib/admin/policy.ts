/** Admin access rules. No imports, so `node --test` can load this file directly. */

export const ADMIN_ROLES = ["viewer", "support", "operator", "owner"] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]

const MFA_ROLES: readonly AdminRole[] = ["operator", "owner"]
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"]
export const MIN_REASON_LENGTH = 5
export const MAX_REASON_LENGTH = 500

export function parseAdminRole(value: unknown): AdminRole | null {
    return ADMIN_ROLES.find(role => role === value) ?? null
}

export function hasRole(actual: AdminRole, required: AdminRole): boolean {
    return ADMIN_ROLES.indexOf(actual) >= ADMIN_ROLES.indexOf(required)
}

export function roleRequiresMfa(role: AdminRole): boolean {
    return MFA_ROLES.includes(role)
}

/** Two-step sign-in is on unless a development stack turns it off; any other environment ignores the setting. */
export function isTwoStepOff(
    setting: string | undefined,
    environment: string | undefined
): boolean {
    return setting === "off" && environment === "development"
}

export function isSafeMethod(method: string): boolean {
    return SAFE_METHODS.includes(method.toUpperCase())
}

type ActionRule = { role: AdminRole; needsReason?: boolean }

/** Every action of the game server's admin API. An unlisted action is refused. */
const PLAYER_ACTION_RULES: Readonly<Record<string, ActionRule>> = {
    player_detail: { role: "viewer" },
    get_inventory: { role: "viewer" },
    get_pets: { role: "viewer" },
    get_feature_states: { role: "viewer" },
    get_relationships: { role: "viewer" },
    kick: { role: "support" },
    answer_support: { role: "support" },
    mute_chat: { role: "support", needsReason: true },
    unmute_chat: { role: "support", needsReason: true },
    transport: { role: "support" },
    set_attributes: { role: "operator" },
    advance_progression: { role: "operator" },
    set_progression: { role: "operator" },
    set_combat_stats: { role: "operator" },
    set_resources: { role: "operator" },
    set_dress_panel: { role: "operator" },
    set_life_skills: { role: "operator" },
    update_item: { role: "operator" },
    update_pet: { role: "operator" },
    set_feature_state: { role: "operator" },
    set_relationship: { role: "operator" },
    delete_relationship: { role: "operator" },
    set_currency: { role: "operator", needsReason: true },
    remove_item: { role: "operator", needsReason: true },
    delete_pet: { role: "operator", needsReason: true },
    send_item: { role: "operator", needsReason: true },
    send_mail: { role: "operator", needsReason: true },
    recall_mail: { role: "operator", needsReason: true },
    ban_account: { role: "operator", needsReason: true },
    unban_account: { role: "operator", needsReason: true },
    restore_item: { role: "operator", needsReason: true },
    restore_snapshot_item: { role: "operator", needsReason: true },
    restore_snapshot: { role: "owner", needsReason: true },
    refresh_rankings: { role: "operator" },
    reward_ranking: { role: "operator", needsReason: true },
    reverse_donate: { role: "owner", needsReason: true },
    set_gm_level: { role: "owner", needsReason: true },
}

export function getPlayerActionRule(action: unknown): ActionRule | null {
    if (typeof action !== "string") return null
    return Object.hasOwn(PLAYER_ACTION_RULES, action)
        ? PLAYER_ACTION_RULES[action]
        : null
}

/** Words for the actions that ask for a reason. */
export const ACTION_LABELS: Readonly<Record<string, string>> = {
    mute_chat: "Cấm chat",
    unmute_chat: "Bỏ cấm chat",
    set_currency: "Sửa tiền",
    remove_item: "Xóa vật phẩm",
    delete_pet: "Xóa pet",
    send_item: "Gửi vật phẩm",
    send_mail: "Gửi thư và quà",
    recall_mail: "Thu hồi quà chưa nhận",
    ban_account: "Khóa tài khoản",
    unban_account: "Mở khóa tài khoản",
    restore_item: "Trả lại vật phẩm",
    restore_snapshot_item: "Lấy lại vật phẩm từ bản lưu",
    restore_snapshot: "Khôi phục nhân vật từ bản lưu",
    reward_ranking: "Trao thưởng bảng xếp hạng",
    reverse_donate: "Đảo phiếu donate",
    set_gm_level: "Đổi quyền GM",
}

export function normalizeReason(value: unknown): string | null {
    if (typeof value !== "string") return null
    const reason = value.trim()
    const isValid =
        reason.length >= MIN_REASON_LENGTH && reason.length <= MAX_REASON_LENGTH
    return isValid ? reason : null
}

/** CSRF check: a state-changing request must come from the dashboard's own pages. */
export function isSameOriginRequest(headers: Headers): boolean {
    const fetchSite = headers.get("sec-fetch-site")
    if (fetchSite) return fetchSite === "same-origin"

    const origin = headers.get("origin")
    const host = headers.get("x-forwarded-host") ?? headers.get("host")
    if (!origin || !host) return false
    try {
        return new URL(origin).host === host
    } catch {
        return false
    }
}

/** Fixed-window limiter kept in this process; enough for one dashboard instance. */
export function createRateLimiter(limit: number, windowMs: number) {
    const windows = new Map<string, { startedAt: number; count: number }>()

    return function allow(key: string, now: number = Date.now()): boolean {
        const current = windows.get(key)
        if (!current || now - current.startedAt >= windowMs) {
            for (const [entryKey, entry] of windows) {
                if (now - entry.startedAt >= windowMs) windows.delete(entryKey)
            }
            windows.set(key, { startedAt: now, count: 1 })
            return true
        }
        windows.set(key, { ...current, count: current.count + 1 })
        return current.count < limit
    }
}
