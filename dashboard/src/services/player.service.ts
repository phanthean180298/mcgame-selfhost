/**
 * Player API service
 */

import { confirmWithReason } from "@/lib/admin/reason-prompt"

import { fetchAPI } from "./api"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"

export type SendPlayerItemPayload = {
    playerId: number
    itemId: number
    templateTableId: number
    count: number
    createdBy?: string
    options?: {
        binded?: boolean
        color?: number
        strengthenLevel?: number
        endureLeft?: number
        endureMax?: number
        maker?: string
        element?: number
        preNameType?: number
        holeNum?: number
        bindMainPropNum1?: number
        bindMainPropNum2?: number
        propLines?: Array<{
            slot: "main1" | "main2" | "prop1" | "prop2" | "active"
            type: number
            value: number
        }>
        gems?: number[]
        flag?: string
        flag2?: string
        flag3?: string
        rawProperties?: Record<string, unknown>
    }
}

export type SendPlayerItemResult = {
    ok: boolean
    player: {
        id: number
        name: string
        level: number
        bagSlots: number
    }
    item: {
        itemId: number
        name: string
        itemType: number
        templateTableId: number
        templateTableName: string
    }
    requestedCount: number
    grantedCount: number
    stackedCount: number
    insertedCount: number
    createdStacks: number
    updatedStacks: number
    insertedItems: Array<{
        instanceId: number
        slotIndex: number
        sid: number
        stackCount: number
    }>
    deliveryMode: "database_only" | "live_session"
    refreshRecommended: boolean
    appliedOptions?: {
        binded: boolean
        color: number
        strengthenLevel: number
        holeNum: number
        propLineCount: number
        gemsCount: number
        rawPropertyCount: number
    }
    statusMessage: string
}

export const playerService = {
    async sendItem(payload: SendPlayerItemPayload) {
        const reason = await confirmWithReason("send_item")
        return fetchAPI<SendPlayerItemResult>(
            DASHBOARD_API_ENDPOINTS.playerSendItem,
            {
                method: "POST",
                body: JSON.stringify({ ...payload, reason }),
            }
        )
    },
}
