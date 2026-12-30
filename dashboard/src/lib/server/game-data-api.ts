import { API_MESSAGES } from "@/constants/api-messages"
import { HTTP_STATUS } from "@/constants/http-status"
import { jsonError } from "@/lib/api/response"
import { DATA_REFUSALS, type DataChange } from "@/lib/bag-contents"
import type { createAdminClient } from "@/lib/supabase/admin"

type DbClient = ReturnType<typeof createAdminClient>
export type DataSubject =
    | "bag"
    | "item"
    | "gear"
    | "slot"
    | "loot"
    | "boss_loot"
    | "gathering"
    | "reward"
    | "plan"

export function dataUnavailable(what: string, detail: string) {
    console.error(what, detail)
    return jsonError({
        code: "game_data_unavailable",
        message: API_MESSAGES.admin.gameDataUnavailable,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    })
}

export function dataRefused(code: string) {
    return jsonError({
        code,
        message: DATA_REFUSALS[code] ?? API_MESSAGES.common.invalidRequest,
        status:
            code === "stale" ? HTTP_STATUS.CONFLICT : HTTP_STATUS.BAD_REQUEST,
    })
}

export function dataAnswer(
    what: string,
    result: { data: unknown; error: { message: string } | null }
) {
    if (result.error) return dataUnavailable(what, result.error.message)
    const status = String((result.data as { status?: unknown } | null)?.status)
    return status === "saved" ? Response.json({ ok: true }) : dataRefused(status)
}

/** The first change of all: undoing it brings the original back. 0 when nothing was changed. */
async function firstChange(
    db: DbClient,
    subject: DataSubject,
    record: number
): Promise<number> {
    const { data, error } = await db.rpc("first_game_data_change", {
        p_subject: subject,
        p_record: record,
    })
    if (error) throw new Error(error.message)
    return (data as DataChange[] | null)?.[0]?.id ?? 0
}

/** The last changes, newest first. The newest id is the version a save must name. */
export async function readChanges(
    db: DbClient,
    subject: DataSubject,
    record: number
): Promise<{ changes: DataChange[]; version: number; origin: number }> {
    const { data, error } = await db.rpc("list_game_data_changes", {
        p_subject: subject,
        p_record: record,
    })
    if (error) throw new Error(error.message)
    const changes = (data ?? []) as DataChange[]
    const version = changes[0]?.id ?? 0
    return { changes, version, origin: await firstChange(db, subject, record) }
}

export function parseId(value: unknown): number | null {
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null
}

/** 0 stands for a record nobody has changed yet. */
export function parseVersion(value: unknown): number | null {
    return Number.isSafeInteger(value) && (value as number) >= 0
        ? (value as number)
        : null
}

const MAX_REASON = 300

export function parseReason(value: unknown): string {
    return typeof value === "string" ? value.trim().slice(0, MAX_REASON) : ""
}
