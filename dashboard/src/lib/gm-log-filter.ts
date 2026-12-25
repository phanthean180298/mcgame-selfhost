/** Search values of the admin log page. No imports, so tests can load it. */

export const GM_LOG_PAGE_SIZE = 50
const MAX_TEXT_LENGTH = 100

export type GmLogFilter = {
    actor: string
    action: string
    targetId: number | null
    day: string
    before: number | null
}

function readId(value: string | null): number | null | undefined {
    const text = value?.trim()
    if (!text) return null
    const id = Number(text)
    return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

export function parseGmLogFilter(params: URLSearchParams): GmLogFilter | null {
    const actor = params.get("actor")?.trim() ?? ""
    const action = params.get("action")?.trim() ?? ""
    const targetId = readId(params.get("target"))
    const before = readId(params.get("before"))
    if (targetId === undefined || before === undefined) return null
    if (Math.max(actor.length, action.length) > MAX_TEXT_LENGTH) return null
    return {
        actor,
        action,
        targetId,
        day: params.get("day")?.trim() ?? "",
        before,
    }
}

/** Makes %, _ and \ ordinary letters in a LIKE pattern. */
export function containsPattern(text: string): string {
    return `%${text.replace(/[\\%_]/g, "\\$&")}%`
}
