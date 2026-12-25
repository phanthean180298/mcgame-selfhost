import { roleRequiresMfa } from "@/lib/admin/policy"
import { readAdminSessionFromRequest } from "@/lib/server/admin-session"
import { twoStepOff } from "@/lib/server/two-step"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

/**
 * The database shows operator data only to a two-step session (public.is_admin). With two-step sign-in off
 * on a development stack, an operator or owner goes through the service role instead.
 */
export async function createOperatorClient(): Promise<
    Awaited<ReturnType<typeof createClient>>
> {
    if (twoStepOff()) {
        const session = await readAdminSessionFromRequest()
        if (session && roleRequiresMfa(session.role)) return createAdminClient()
    }
    return createClient()
}
