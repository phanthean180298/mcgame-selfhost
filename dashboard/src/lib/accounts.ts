/** The view of one account. Types and wording only. */
import type { AlertKind, AlertStatus, Evidence } from "@/lib/watch"

export type AccountRow = {
    id: string
    username: string
    characters: { id: number; name: string; level: number | null }[]
    is_banned: boolean
    ban_expiry: string | null
    new_alerts: number
    last_login: string | null
    last_address: string | null
    total: number
}

export type AccountOverview = {
    account: {
        id: string
        username: string
        created_at: string
        last_login: string | null
        is_banned: boolean
        ban_reason: string | null
        ban_expiry: string | null
    }
    characters: {
        id: number
        name: string
        level: number | null
        last_active: string | null
    }[]
    addresses: {
        address: string
        logins: number
        failed: number
        last_login: string
    }[]
    alerts: {
        id: number
        kind: AlertKind
        status: AlertStatus
        last_seen: string
        evidence: Evidence
        address: string | null
    }[]
    donate: { donate: number; coin: number } | null
    ledger: {
        id: number
        asset: string
        amount: number
        balance: number
        reason: string
        created_at: string
    }[]
    mails: {
        id: number
        character: string
        title: string
        money: number
        gold: number
        has_item: boolean
        claimed_at: string | null
        read_at: string | null
        created_at: string
    }[]
    bans: {
        id: number
        action: "ban_account" | "unban_account"
        actor: string
        reason: string | null
        created_at: string
    }[]
}

export const FILTERS: Readonly<Record<string, string>> = {
    "": "Tất cả",
    online: "Đang online",
    banned: "Đang bị khóa",
    alert: "Có cảnh báo mới",
}

export const ACCOUNTS_PER_PAGE = 50

export const ASSETS: Readonly<Record<string, string>> = {
    donate: "Donate",
    coin: "Coin",
    coin_exchanged: "Coin đã đổi ra vàng",
    donate_owed: "Nợ donate",
    coin_owed: "Nợ coin",
}

export const LEDGER_REASONS: Readonly<Record<string, string>> = {
    order: "Nạp",
    reverse: "Đảo phiếu",
    exchange: "Đổi ra vàng",
    purchase: "Mua ở shop donate",
}
