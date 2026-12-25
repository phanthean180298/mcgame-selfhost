import { createHash } from "crypto"

import { type AdminSession, getAdminSecret } from "@/lib/admin-auth"
import { parseAdminRole, roleRequiresMfa } from "@/lib/admin/policy"
import { twoStepOff } from "@/lib/server/two-step"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type AdminAccess =
    | { status: "ok"; session: AdminSession }
    | { status: "anonymous" }
    | { status: "forbidden" }
    | { status: "mfa_required" }
    | { status: "unavailable" }

const ACCESS_CACHE_TTL_MS = 15_000
const ACCESS_CACHE_MAX_ENTRIES = 500

/** Pages load many icons at once; a short cache avoids one auth call per icon. */
const accessCache = new Map<
    string,
    { access: AdminAccess; expiresAt: number }
>()

function readAssuranceLevel(verifiedToken: string): string {
    try {
        const payload = verifiedToken.split(".")[1] ?? ""
        const claims = JSON.parse(
            Buffer.from(payload, "base64url").toString("utf8")
        ) as { aal?: unknown }
        return typeof claims.aal === "string" ? claims.aal : "aal1"
    } catch {
        return "aal1"
    }
}

function rememberAccess(key: string, access: AdminAccess): void {
    if (accessCache.size >= ACCESS_CACHE_MAX_ENTRIES) accessCache.clear()
    accessCache.set(key, {
        access,
        expiresAt: Date.now() + ACCESS_CACHE_TTL_MS,
    })
}

async function lookUpAccess(
    supabase: Awaited<ReturnType<typeof createClient>>,
    token: string
): Promise<AdminAccess> {
    const {
        data: { user },
        error: userError,
    } = await supabase.auth.getUser(token)
    if (userError || !user) return { status: "anonymous" }

    const { data, error } = await createAdminClient()
        .from("admin_users")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle()
    if (error) {
        console.error("[admin-session] role lookup failed:", error.message)
        return { status: "unavailable" }
    }

    const role = parseAdminRole(data?.role)
    if (!role) return { status: "forbidden" }
    if (
        roleRequiresMfa(role) &&
        !twoStepOff() &&
        readAssuranceLevel(token) !== "aal2"
    ) {
        return { status: "mfa_required" }
    }

    return {
        status: "ok",
        session: {
            secret: getAdminSecret(),
            user: user.email ?? user.id,
            userId: user.id,
            role,
        },
    }
}

export async function resolveAdminAccess(): Promise<AdminAccess> {
    try {
        const supabase = await createClient()
        const {
            data: { session },
        } = await supabase.auth.getSession()
        const token = session?.access_token
        if (!token) return { status: "anonymous" }

        const key = createHash("sha256").update(token).digest("hex")
        const cached = accessCache.get(key)
        if (cached && cached.expiresAt > Date.now()) return cached.access

        const access = await lookUpAccess(supabase, token)
        if (access.status === "ok") rememberAccess(key, access)
        return access
    } catch (error) {
        console.error("[admin-session] access check failed:", error)
        return { status: "unavailable" }
    }
}

export async function readAdminSessionFromRequest(
    _request?: unknown
): Promise<AdminSession | null> {
    const access = await resolveAdminAccess()
    return access.status === "ok" ? access.session : null
}
