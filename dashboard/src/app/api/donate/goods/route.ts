import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkGood, type Good } from "@/lib/donate"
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

async function handleGet() {
    const db = createAdminClient()
    const { data, error } = await db
        .from("donate_goods")
        .select("*")
        .order("sort_order")
        .order("id")
    if (error) return donateUnavailable("goods not listed", error.message)
    const rows = data as Good[]
    const names = await loadItemNames(
        db,
        rows.map(row => row.template_id)
    )
    return NextResponse.json({ rows, names })
}

async function handlePost(request: NextRequest) {
    const body = await readBody(request)
    const checked = checkGood(body)
    if ("problem" in checked) return donateRefused("invalid", checked.problem)
    const { value } = checked
    const db = createAdminClient()
    const names = await readItemNames(db, [value.template_id]).catch(() => null)
    if (!names) return donateUnavailable("goods not saved", "names not read")
    const wanted = [itemKey(value.item_type, value.template_id)]
    if (wanted.some(key => !Object.hasOwn(names, key))) {
        return donateRefused(
            "unknown_item",
            API_MESSAGES.admin.donateItemUnknown
        )
    }

    const id = parseId(String((body as { id?: unknown }).id ?? ""))
    const row = { ...value, updated_at: new Date().toISOString() }
    const table = db.from("donate_goods")
    const { error } = await (id
        ? table.update(row).eq("id", id).select("id").single()
        : table.insert(row).select("id").single())
    if (error) return donateUnavailable("goods not saved", error.message)
    return NextResponse.json({ ok: true })
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("operator", handlePost)
