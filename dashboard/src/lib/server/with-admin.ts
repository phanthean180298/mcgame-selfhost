import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import {
    type AdminRole,
    createRateLimiter,
    hasRole,
    isSafeMethod,
    isSameOriginRequest,
} from "@/lib/admin/policy"
import { jsonError } from "@/lib/api/response"
import {
    type AdminAccess,
    resolveAdminAccess,
} from "@/lib/server/admin-session"
import { beginGmAction, finishGmAction } from "@/lib/server/gm-log"

const RATE_WINDOW_MS = 60_000
const allowWrite = createRateLimiter(120, RATE_WINDOW_MS)
const allowRead = createRateLimiter(3000, RATE_WINDOW_MS)

type RouteHandler<Context> = (
    request: NextRequest,
    context: Context
) => Response | Promise<Response>

function denyAccess(status: Exclude<AdminAccess["status"], "ok">): Response {
    switch (status) {
        case "anonymous":
            return jsonError({
                code: "admin_auth_required",
                message: API_MESSAGES.admin.loginRequired,
                status: HTTP_STATUS.UNAUTHORIZED,
            })
        case "mfa_required":
            return jsonError({
                code: "admin_mfa_required",
                message: API_MESSAGES.admin.mfaRequired,
                status: HTTP_STATUS.FORBIDDEN,
            })
        case "forbidden":
            return denyRole()
        case "unavailable":
            return jsonError({
                code: "admin_auth_unavailable",
                message: API_MESSAGES.admin.authUnavailable,
                status: HTTP_STATUS.SERVICE_UNAVAILABLE,
            })
    }
}

export function denyRole(): Response {
    return jsonError({
        code: "admin_role_forbidden",
        message: API_MESSAGES.admin.roleForbidden,
        status: HTTP_STATUS.FORBIDDEN,
    })
}

/**
 * Wraps an API route: session, role, CSRF and rate limit run before the handler, then writes are
 * logged. Viewer-level POST routes only forward to the game server, which keeps that log itself.
 */
export function withAdmin<Context = unknown>(
    requiredRole: AdminRole,
    handler: RouteHandler<Context>
): RouteHandler<Context> {
    return async function guardedRoute(request, context) {
        const access = await resolveAdminAccess()
        if (access.status !== "ok") return denyAccess(access.status)
        if (!hasRole(access.session.role, requiredRole)) return denyRole()

        const isSafe = isSafeMethod(request.method)
        if (!isSafe && !isSameOriginRequest(request.headers)) {
            return jsonError({
                code: "cross_origin_forbidden",
                message: API_MESSAGES.admin.crossOriginForbidden,
                status: HTTP_STATUS.FORBIDDEN,
            })
        }

        const allow = isSafe ? allowRead : allowWrite
        if (!allow(access.session.userId)) {
            return jsonError({
                code: "admin_rate_limited",
                message: API_MESSAGES.admin.rateLimited,
                status: HTTP_STATUS.TOO_MANY_REQUESTS,
            })
        }

        const isLoggedHere = !isSafe && requiredRole !== "viewer"
        if (!isLoggedHere) return handler(request, context)

        const logId = await beginGmAction(request, access.session)
        if (logId === null) {
            return jsonError({
                code: "gm_log_unavailable",
                message: API_MESSAGES.admin.gmLogUnavailable,
                status: HTTP_STATUS.SERVICE_UNAVAILABLE,
            })
        }
        let succeeded = false
        try {
            const response = await handler(request, context)
            succeeded = response.ok
            return response
        } finally {
            await finishGmAction(logId, succeeded)
        }
    }
}
