/**
 * The game client drops a typed code without sending it unless it starts with one of these letters
 * or has exactly nine characters (AwardPanelAll.take). No imports, so tests load this directly.
 */
const CLIENT_CODE = /^([NGDAO].*|.{9})$/

export const MIN_RANDOM_CODE_LENGTH = 8
export const MAX_RANDOM_CODE_LENGTH = 32

export function canEnterInClient(code: string): boolean {
    return CLIENT_CODE.test(code)
}
