import { jsonSuccess } from "@/lib/api/response"
import { createClient } from "@/lib/supabase/server"
import { withAdmin } from "@/lib/server/with-admin"

async function handleDelete() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    return jsonSuccess({ ok: true })
}

export const DELETE = withAdmin("viewer", handleDelete)
