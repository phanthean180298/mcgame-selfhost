import type { NextRequest } from "next/server"

import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import {
    readObject,
    watchAnswer,
    watchRefused,
    watchUnavailable,
} from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKind, mailProblem } from "@/lib/watch"

export const dynamic = "force-dynamic"

async function handleGet() {
    const { data, error } = await createAdminClient()
        .from("alert_mail_rules")
        .select("kind, is_enabled, subject, body, record_until")
        .order("kind", { ascending: false })
    if (error) return watchUnavailable("mail rules not read", error.message)
    return Response.json({ rows: data })
}

async function handlePut(request: NextRequest) {
    const body = await readObject(request)
    const session = await readAdminSessionFromRequest(request)
    const { kind, is_enabled, subject, body: text } = body ?? {}
    if (
        !session ||
        !isKind(kind) ||
        typeof is_enabled !== "boolean" ||
        typeof subject !== "string" ||
        typeof text !== "string" ||
        mailProblem({ subject, body: text })
    ) {
        return watchRefused("invalid_mail")
    }
    const result = await createAdminClient().rpc("save_alert_mail_rule", {
        p_kind: kind,
        p_enabled: is_enabled,
        p_subject: subject,
        p_body: text,
        p_actor: session.user || session.userId,
    })
    return result.data === "invalid"
        ? watchRefused("invalid_mail")
        : watchAnswer("mail rule not saved", result)
}

export const GET = withAdmin("operator", handleGet)
export const PUT = withAdmin("operator", handlePut)
