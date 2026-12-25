import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkMilestone, type Milestone } from "@/lib/donate"
import {
    donateRefused,
    donateUnavailable,
    readBody,
} from "@/lib/server/donate-api"
import { loadItemNames, readItemNames } from "@/lib/server/item-names"
import { withAdmin } from "@/lib/server/with-admin"
import { itemKey, parseId } from "@/lib/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const UNIQUE_VIOLATION = "23505"

async function handleGet() {
    const db = createAdminClient()
    const { data, error } = await db
        .from("coin_milestones")
        .select("*")
        .order("coin_needed")
        .order("id")
    if (error) return donateUnavailable("milestones not listed", error.message)
    const rows = data as Milestone[]
    const names = await loadItemNames(
        db,
        rows.flatMap(row => row.items.map(item => item.id))
    )
    return NextResponse.json({ rows, names })
}

async function handlePost(request: NextRequest) {
    const body = await readBody(request)
    const checked = checkMilestone(body)
    if ("problem" in checked) return donateRefused("invalid", checked.problem)
    const { value } = checked
    const db = createAdminClient()
    const names = await readItemNames(db, value.items.map(item => item.id)).catch(() => null)
    if (!names) return donateUnavailable("milestones not saved", "names not read")
    const wanted = value.items.map(item => itemKey(item.type, item.id))
    if (wanted.some(key => !Object.hasOwn(names, key))) {
        return donateRefused(
            "unknown_item",
            API_MESSAGES.admin.donateItemUnknown
        )
    }

    const id = parseId(String((body as { id?: unknown }).id ?? ""))
    const row = { ...value, updated_at: new Date().toISOString() }
    const table = db.from("coin_milestones")
    const { error } = await (id
        ? table.update(row).eq("id", id).select("id").single()
        : table.insert(row).select("id").single())
    if (error?.code === UNIQUE_VIOLATION) {
        return donateRefused("taken", API_MESSAGES.admin.donateMilestoneTaken)
    }
    if (error) return donateUnavailable("milestones not saved", error.message)
    return NextResponse.json({ ok: true })
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("operator", handlePost)
