import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { EVENT_REFUSALS } from "@/lib/events"

export function eventsUnavailable(what: string, detail: string) {
    console.error(what, detail)
    return jsonError({
        code: "events_unavailable",
        message: API_MESSAGES.admin.eventsUnavailable,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    })
}

export function eventsRefused(message: string, code = "invalid") {
    return jsonError({ code, message, status: HTTP_STATUS.BAD_REQUEST })
}

/** Turns the answer of a database function into a response. */
export function eventsAnswer(
    what: string,
    result: { data: unknown; error: { message: string } | null }
) {
    if (result.error) return eventsUnavailable(what, result.error.message)
    const answer = String(result.data)
    if (answer === "saved") return Response.json({ ok: true })
    return eventsRefused(
        EVENT_REFUSALS[answer] ?? API_MESSAGES.common.invalidRequest,
        answer
    )
}
