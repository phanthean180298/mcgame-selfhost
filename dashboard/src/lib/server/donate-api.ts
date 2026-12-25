import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"

export const DONATE_SWITCH_KEY = "donate_enabled"

export function donateUnavailable(what: string, detail: string) {
    console.error(what, detail)
    return jsonError({
        code: "donate_unavailable",
        message: API_MESSAGES.admin.donateUnavailable,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    })
}

export function donateRefused(code: string, message: string) {
    return jsonError({ code, message, status: HTTP_STATUS.BAD_REQUEST })
}

export async function readBody(request: NextRequest): Promise<unknown> {
    return request.json().catch(() => null)
}
