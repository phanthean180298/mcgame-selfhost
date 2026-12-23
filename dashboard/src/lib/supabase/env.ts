/**
 * The library names the cookie after the Supabase host. In Docker the browser uses localhost and the
 * server uses api-gw, so without one fixed name the server never sees the browser's session.
 */
export const AUTH_COOKIE_OPTIONS = { name: "sb-mcgame-auth-token" } as const

export function getSupabasePublicUrl(): string {
    return process.env.NEXT_PUBLIC_SUPABASE_URL!
}

export function getSupabaseServerUrl(): string {
    return process.env.SUPABASE_INTERNAL_URL || getSupabasePublicUrl()
}

export function getSupabasePublishableKey(): string {
    return process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
}

export function getSupabaseServiceRoleKey(): string {
    return process.env.SUPABASE_SERVICE_ROLE_KEY!
}
