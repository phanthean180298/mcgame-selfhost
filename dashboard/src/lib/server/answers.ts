import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"

type Refusals = Readonly<Record<string, string>>

const CONFLICTS = new Set(["gone", "already"])

export function unavailable(what: string, detail: string) {
    console.error(what, detail)
    return jsonError({
        code: "data_unavailable",
        message: API_MESSAGES.admin.dataUnavailable,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    })
}

export function refused(code: string, message?: string) {
    return jsonError({
        code,
        message: message ?? API_MESSAGES.common.invalidRequest,
        status: CONFLICTS.has(code)
            ? HTTP_STATUS.CONFLICT
            : HTTP_STATUS.BAD_REQUEST,
    })
}

/** Turns the answer of a database function into a response. Only "saved" is a success. */
export function answered(
    what: string,
    result: { data: unknown; error: { message: string } | null },
    refusals: Refusals
) {
    if (result.error) return unavailable(what, result.error.message)
    const answer = String(result.data)
    return answer === "saved"
        ? Response.json({ ok: true })
        : refused(answer, refusals[answer])
}

export async function readActor(request: NextRequest): Promise<string> {
    const session = await readAdminSessionFromRequest(request)
    if (!session) throw new Error("no session behind withAdmin")
    return session.user || session.userId
}
