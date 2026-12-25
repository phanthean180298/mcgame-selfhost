import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { checkPlan, EVENT_REFUSALS } from "@/lib/events"
import {
    eventsAnswer,
    eventsRefused,
    eventsUnavailable,
} from "@/lib/server/events-api"
import { withAdmin } from "@/lib/server/with-admin"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const BOSS_SWITCH = "schedule_boss_enabled"

async function handleGet() {
    const db = createAdminClient()
    const [events, boosts, boss] = await Promise.all([
        db.rpc("list_event_schedule"),
        db.rpc("list_timed_multipliers"),
        db
            .from("game_tuning")
            .select("value")
            .eq("key", BOSS_SWITCH)
            .maybeSingle(),
    ])
    const error = events.error ?? boosts.error ?? boss.error
    if (error) return eventsUnavailable("events not listed", error.message)
    return NextResponse.json({
        events: events.data,
        boosts: boosts.data,
        areBossesOn: boss.data?.value === true,
    })
}

/** `{code, isOn}` switches an event, `{code, plan}` saves its hours. */
async function handlePut(request: NextRequest) {
    const body = (await request.json().catch(() => null)) as {
        code?: unknown
        isOn?: unknown
        plan?: unknown
    } | null
    if (typeof body?.code !== "string") {
        return eventsRefused(API_MESSAGES.common.invalidRequest)
    }
    const db = createAdminClient()
    if (typeof body.isOn === "boolean") {
        return eventsAnswer(
            "event not switched",
            await db.rpc("switch_event", {
                p_code: body.code,
                p_on: body.isOn,
            })
        )
    }

    const { data: row, error } = await db
        .from("event_schedule")
        .select("min_minutes, max_opens")
        .eq("code", body.code)
        .maybeSingle()
    if (error) return eventsUnavailable("event not read", error.message)
    if (!row) return eventsRefused(EVENT_REFUSALS.not_found, "not_found")
    const checked = checkPlan(body.plan, row)
    if ("problem" in checked) return eventsRefused(checked.problem)
    const { value } = checked
    return eventsAnswer(
        "event not saved",
        await db.rpc("save_event_schedule", {
            p_code: body.code,
            p_days: value.days,
            p_opens: value.opens,
            p_length: value.length_minutes,
            p_every_weeks: value.every_weeks,
            p_first_day: value.first_day,
            p_from: value.from_date,
            p_until: value.until_date,
        })
    )
}

export const GET = withAdmin("viewer", handleGet)
export const PUT = withAdmin("operator", handlePut)
