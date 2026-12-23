import { createBrowserClient } from "@supabase/ssr"

import {
    AUTH_COOKIE_OPTIONS,
    getSupabasePublicUrl,
    getSupabasePublishableKey,
} from "@/lib/supabase/env"

export function createClient() {
    return createBrowserClient(
        getSupabasePublicUrl(),
        getSupabasePublishableKey(),
        { cookieOptions: AUTH_COOKIE_OPTIONS }
    )
}
