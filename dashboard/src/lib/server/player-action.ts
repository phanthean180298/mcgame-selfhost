import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import {
    getPlayerActionRule,
    hasRole,
    normalizeReason,
} from "@/lib/admin/policy"
import { jsonError } from "@/lib/api/response"
import { proxyAdminServerRequest } from "@/lib/server/admin-server"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { denyRole } from "@/lib/server/with-admin"

type ActionBody = {
    action?: unknown
    reason?: unknown
    targetId?: unknown
    playerId?: unknown
}

/** Checks the role and reason of one player action, logs it, then forwards it. */
export async function proxyPlayerAction(
    request: NextRequest,
    pathname: string,
    fixedAction?: string
): Promise<Response> {
    const session = await readAdminSessionFromRequest(request)
    if (!session) {
        return jsonError({
            code: "admin_auth_required",
            message: API_MESSAGES.admin.loginRequired,
            status: HTTP_STATUS.UNAUTHORIZED,
        })
    }

    const body = (await request
        .clone()
        .json()
        .catch(() => null)) as ActionBody | null
    const action = fixedAction ?? body?.action
    const rule = getPlayerActionRule(action)
    if (!body || !rule) {
        return jsonError({
            code: "invalid_action",
            message: API_MESSAGES.common.invalidRequestPayload,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }
    if (!hasRole(session.role, rule.role)) return denyRole()

    const reason = normalizeReason(body.reason)
    if (rule.needsReason && !reason) {
        return jsonError({
            code: "admin_reason_required",
            message: API_MESSAGES.admin.reasonRequired,
            status: HTTP_STATUS.BAD_REQUEST,
        })
    }
    if (rule.role !== "viewer") {
        console.info(
            JSON.stringify({
                event: "admin_action",
                userId: session.userId,
                role: session.role,
                action,
                targetId: body.targetId ?? body.playerId ?? null,
                reason,
            })
        )
    }

    return proxyAdminServerRequest(request, session, pathname)
}
