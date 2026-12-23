import { redirect } from "next/navigation"

import { MfaForm } from "@/components/mfa-form"
import { APP_ROUTES } from "@/lib/routes"
import { resolveAdminAccess } from "@/lib/server/admin-session"

export default async function MfaPage() {
    const access = await resolveAdminAccess()
    if (access.status === "ok") redirect(APP_ROUTES.dashboard)
    if (access.status !== "mfa_required") {
        redirect(`${APP_ROUTES.login}?denied=${access.status}`)
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-16">
            <MfaForm />
        </main>
    )
}
