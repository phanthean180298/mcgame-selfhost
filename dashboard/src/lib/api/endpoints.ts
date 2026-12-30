const defaultDashboardAPIBasePath = "/api"

function normalizeAPIBasePath(raw: string | undefined): string {
    const value = raw?.trim()
    if (!value) {
        return defaultDashboardAPIBasePath
    }

    const normalized = value.startsWith("/") ? value : `/${value}`
    if (normalized.endsWith("/") && normalized.length > 1) {
        return normalized.slice(0, -1)
    }

    return normalized
}

function normalizeAPIPath(pathname: string): string {
    return pathname.startsWith("/") ? pathname : `/${pathname}`
}

function joinPathSegments(...segments: Array<string | number>): string {
    const normalized = segments
        .map(segment =>
            String(segment)
                .trim()
                .replace(/^\/+|\/+$/g, "")
        )
        .filter(Boolean)

    return normalized.length > 0 ? `/${normalized.join("/")}` : "/"
}

export const DASHBOARD_API_ENDPOINTS = {
    adminSession: "/admin/session",
    creatures: "/creatures",
    dressPanelCatalog: "/dress-panel/catalog",
    giftCodeCampaigns: "/gift-codes/campaigns",
    boxItems: "/box-items",
    boxItemAwards: "/box-items/awards",
    boxItemAwardOptions: "/box-items/award-options",
    gameDataUndo: "/game-data/undo",
    gathering: "/gathering",
    shops: "/shops",
    shopGoods: (shop: number | string) => `/shops/${shop}`,
    shopSlot: (slot: number | string) => `/shops/slots/${slot}`,
    items: "/items",
    itemDetail: (itemId: number, tableId?: number) =>
        `/items/${itemId}${tableId ? `?tableId=${tableId}` : ""}`,
    sceneItems: "/scene-items",
    activities: "/activities",
    dailySigninRewards: "/daily-signin-rewards",
    dailySigninRewardOptions: "/daily-signin-rewards/options",
    loot: "/loot",
    lootDetail: (cid: number | string) => `/loot/${cid}`,
    lootItemOptions: "/loot/item-options",
    bossLoot: "/boss-loot",
    bossLootDetail: (nid: number | string) => `/boss-loot/${nid}`,
    bossLootItemOptions: "/boss-loot/item-options",
    itemGems: "/items/gems",
    itemEquipSuitDefaults: "/items/equip-suit-defaults",
    mapChunks: (mapId: string | number) =>
        joinPathSegments("map", mapId, "chunks"),
    mapTiles: (mapId: string | number) =>
        joinPathSegments("map", mapId, "tiles"),
    mapTileAsset: (
        mapId: string | number,
        ...pathSegments: Array<string | number>
    ) => joinPathSegments("map", mapId, "tiles", ...pathSegments),
    players: "/players",
    playerSendItem: "/players/send-item",
    playerHistory: (playerId: string | number) =>
        joinPathSegments("players", playerId, "history"),
    playerAction: (playerId: string | number) =>
        joinPathSegments("players", playerId, "action"),
    mails: "/mails",
    mailRecall: "/mails/recall",
    mailRecipients: "/mails/recipients",
    giftTables: "/gifts/tables",
    giftTable: (id: number) => `/gifts/tables/${id}`,
    giftPlans: "/gifts/plans",
    giftPlan: (id: number) => `/gifts/plans/${id}`,
    giftSets: "/gifts/sets",
    giftOptions: "/gifts/options",
    giftCodeUses: "/gift-codes/uses",
    transfers: "/transfers",
    funnels: "/transfers/funnels",
    support: "/support",
    economyReport: (day: string) => `/economy/report?day=${day}`,
    gmLog: "/gm-log",
    announcements: "/announcements",
    announcement: (id: number) => `/announcements/${id}`,
    rankings: "/rankings",
    rankingsRefresh: "/rankings/refresh",
    rankingsHidden: "/rankings/hidden",
    rankingHidden: (id: number) => `/rankings/hidden/${id}`,
    rankingSnapshots: "/rankings/snapshots",
    rankingSnapshot: (id: number) => `/rankings/snapshots/${id}`,
    accounts: "/accounts",
    account: (id: string) => `/accounts/${id}`,
    sitePosts: "/site-posts",
    addresses: "/addresses",
    addressAccounts: (address: string) =>
        `/addresses/accounts?address=${encodeURIComponent(address)}`,
    addressRule: (id: number) => `/addresses/rules/${id}`,
    alerts: "/alerts",
    alert: (id: number) => `/alerts/${id}`,
    alertMails: "/alerts/mails",
    backup: "/backup",
    events: "/events",
    eventBoosts: "/events/boosts",
    npcs: "/npcs",
    donateAccounts: "/donate/accounts",
    donateOrders: "/donate/orders",
    donateReverse: (orderId: number) => `/donate/orders/${orderId}/reverse`,
    donateSwitch: "/donate/switch",
    donateMilestones: "/donate/milestones",
    donateGoods: "/donate/goods",
    donateReport: "/donate/report",
    playerSnapshots: (id: number) => `/players/${id}/snapshots`,
    playerSnapshot: (id: number, snapshotId: number) =>
        `/players/${id}/snapshots/${snapshotId}`,
    lines: "/lines",
    lineByID: (id: number) => joinPathSegments("lines", id),
    gameConfigServer: "/game-config/server",
    gameConfigTuning: "/game-config/tuning",
    gameConfigGM: "/game-config/gm",
} as const

export const ADMIN_SERVER_ENDPOINTS = {
    playerSessions: "/api/admin/players/sessions",
    playerSendItem: "/api/admin/players/send-item",
    playerAction: "/api/admin/players/action",
    mails: "/api/admin/mails",
    rankingsRefresh: "/api/admin/rankings/refresh",
    supportAnswer: "/api/admin/support/answer",
} as const

export function buildDashboardAPIPath(pathname: string): string {
    return `${normalizeAPIBasePath(process.env.NEXT_PUBLIC_API_URL)}${normalizeAPIPath(pathname)}`
}
