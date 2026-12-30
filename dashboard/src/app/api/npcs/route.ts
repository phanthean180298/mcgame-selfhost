import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkNpcPlan, NPC_REFUSALS, readNpcIds } from "@/lib/npcs"
import { readSpots } from "@/lib/npc-week"
import { eventsRefused, eventsUnavailable } from "@/lib/server/events-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

async function handleGet() {
    const db = createAdminClient()
    const [npcs, events] = await Promise.all([
        db.rpc("list_npc_settings"),
        db.rpc("list_event_schedule"),
    ])
    const error = npcs.error ?? events.error
    if (error) return eventsUnavailable("npcs not listed", error.message)
    return NextResponse.json({ npcs: npcs.data, events: events.data })
}

/** `{npcs, plan, spots?}` gives the same plan to every person of the list. Without spots their places stay. */
async function handlePut(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as {
        npcs?: unknown
        plan?: unknown
        spots?: unknown
    } | null
    const ids = readNpcIds(body?.npcs)
    if (!ids) return eventsRefused(API_MESSAGES.common.invalidRequest)
    const spots = body?.spots === undefined ? null : readSpots(body.spots)
    if (body?.spots !== undefined && !spots) {
        return eventsRefused(NPC_REFUSALS.invalid)
    }
    const checked = checkNpcPlan(body?.plan)
    if ("problem" in checked) return eventsRefused(checked.problem)
    const { value } = checked
    const { data, error } = await createAdminClient().rpc("save_npc_schedule", {
        p_npcs: ids,
        p_mode: value.mode,
        p_event: value.event_code,
        p_lead: value.lead_minutes,
        p_stay: value.stay_minutes,
        p_open: value.open_minute,
        p_length: value.length_minutes,
        p_from: value.from_date,
        p_until: value.until_date,
        p_random: value.is_random,
        p_slots: value.slots,
        p_spots: spots,
    })
    if (error) return eventsUnavailable("npc plan not saved", error.message)
    const answer = String(data)
    if (answer === "saved") return Response.json({ ok: true })
    return eventsRefused(
        NPC_REFUSALS[answer] ?? API_MESSAGES.common.invalidRequest,
        answer
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
