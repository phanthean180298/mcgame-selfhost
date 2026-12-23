import { NextResponse, type NextRequest } from "next/server"

import { APP_ROUTES } from "@/lib/routes"
import { updateSession } from "@/lib/supabase/middleware"

/** Refreshes the session and sends signed-out visitors to the login page. API routes check
 *  the role themselves through `withAdmin`; this is not the only gate. */
export async function middleware(request: NextRequest) {
    const { user, supabaseResponse } = await updateSession(request)
    if (user) return supabaseResponse

    const response = NextResponse.redirect(
        new URL(APP_ROUTES.login, request.url)
    )
    supabaseResponse.cookies.getAll().forEach(cookie => {
        response.cookies.set(cookie)
    })
    return response
}

export const config = {
    matcher: ["/", "/dashboard/:path*"],
}
