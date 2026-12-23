import { redirect } from "next/navigation"

import { Header } from "@/components/header"
import { ReasonDialog } from "@/components/reason-dialog"
import { Sidebar } from "@/components/sidebar"
import { getAdminDisplayName } from "@/lib/admin-auth"
import { APP_ROUTES } from "@/lib/routes"
import { resolveAdminAccess } from "@/lib/server/admin-session"

/** Access is checked per request; a prerendered page would freeze the build-time "no session". */
export const dynamic = "force-dynamic"

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const access = await resolveAdminAccess()
    if (access.status === "mfa_required") redirect(APP_ROUTES.loginMfa)
    if (access.status !== "ok") {
        redirect(`${APP_ROUTES.login}?denied=${access.status}`)
    }
    const adminUser = getAdminDisplayName(access.session.user)

    return (
        <div className="flex h-screen overflow-hidden">
            <Sidebar adminUser={adminUser} />
            <div className="flex flex-1 flex-col overflow-hidden">
                <Header adminUser={adminUser} />
                <main className="flex-1 overflow-y-auto bg-muted/40 p-6">
                    {children}
                </main>
            </div>
            <ReasonDialog />
        </div>
    )
}
