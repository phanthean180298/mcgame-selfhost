import { isTwoStepOff } from "@/lib/admin/policy"

export function twoStepOff(): boolean {
    return isTwoStepOff(
        process.env.ADMIN_TWO_STEP,
        process.env.GAME_SERVER_ENVIRONMENT
    )
}
