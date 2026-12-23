import { API_MESSAGES } from "@/constants/api-messages"
import { getPlayerActionRule } from "@/lib/admin/policy"

type ReasonAsker = (action: string) => Promise<string | null>

let askForReason: ReasonAsker | null = null

/** The dashboard layout mounts one dialog, which registers itself here. */
export function registerReasonAsker(asker: ReasonAsker): () => void {
    askForReason = asker
    return () => {
        if (askForReason === asker) askForReason = null
    }
}

/** Asks for confirmation and a reason when the action needs one; throws on cancel. */
export async function confirmWithReason(
    action: string
): Promise<string | undefined> {
    if (!getPlayerActionRule(action)?.needsReason) return undefined

    const reason = askForReason ? await askForReason(action) : null
    if (!reason) throw new Error(API_MESSAGES.admin.actionCancelled)
    return reason
}
