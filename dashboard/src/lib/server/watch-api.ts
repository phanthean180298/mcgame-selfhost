import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { WATCH_REFUSALS } from "@/lib/watch"

export function watchUnavailable(what: string, detail: string) {
    console.error(what, detail)
    return jsonError({
        code: "watch_unavailable",
        message: API_MESSAGES.admin.watchUnavailable,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    })
}

export function watchRefused(code: string) {
    return jsonError({
        code,
        message: WATCH_REFUSALS[code] ?? API_MESSAGES.common.invalidRequest,
        status:
            code === "stale" || code === "gone"
                ? HTTP_STATUS.CONFLICT
                : HTTP_STATUS.BAD_REQUEST,
    })
}

/** Turns the answer of a database function into a response. */
export function watchAnswer(
    what: string,
    result: { data: unknown; error: { message: string } | null }
) {
    if (result.error) return watchUnavailable(what, result.error.message)
    const answer = String(result.data)
    return answer === "saved" ? Response.json({ ok: true }) : watchRefused(answer)
}

export async function readObject(
    request: NextRequest
): Promise<Record<string, unknown> | null> {
    const body: unknown = await request.json().catch(() => null)
    return body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : null
}
