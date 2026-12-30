/** Names of the numbers in a creature row. No imports, so `node --test` can load this file directly. */

export type CreatureMap = {
    id: number
    name: string
    low: number
    high: number
    boss: boolean
}

export type CreatureRow = {
    id: number
    name: string
    level: number
    kind: number
    element: number
    catchable: boolean
    maps: CreatureMap[]
    drops: number
}

export const CREATURE_KINDS: Readonly<Record<number, string>> = {
    1: "Người",
    2: "Thú",
    3: "Thực vật",
    4: "Máy móc",
    5: "Ác ma",
    6: "Rồng",
    7: "Boss",
}

export const CREATURE_ELEMENTS: Readonly<Record<number, string>> = {
    1: "Quang",
    2: "Ám",
    3: "Phong",
    4: "Thổ",
    5: "Thủy",
    6: "Hỏa",
}

const PATTERN_SIGNS = /[\\%_]/g

/** A number looks for the id, anything else for a part of the name. */
export function readCreatureSearch(
    raw: string | null
): { id: number } | { name: string } | null {
    const text = (raw ?? "").trim().slice(0, 60)
    if (!text) return null
    if (/^\d{1,9}$/.test(text)) return { id: Number(text) }
    return { name: `%${text.replace(PATTERN_SIGNS, "\\$&")}%` }
}

/** The data has a row for each level of a map: one entry per map, with its lowest and highest level. */
export function groupByMap(
    stands: { id: number; name: string; level: number; boss: boolean }[]
): CreatureMap[] {
    const ids = [...new Set(stands.map(stand => stand.id))]
    return ids.map(id => {
        const own = stands.filter(stand => stand.id === id)
        const levels = own.map(stand => stand.level)
        return {
            id,
            name: own[0].name,
            low: Math.min(...levels),
            high: Math.max(...levels),
            boss: own.some(stand => stand.boss),
        }
    })
}

/** Levels on the maps, or the level of the row itself where it stands on no map. */
export function levelText(row: Pick<CreatureRow, "level" | "maps">): string {
    if (row.maps.length === 0) return row.level > 0 ? String(row.level) : ""
    const low = Math.min(...row.maps.map(map => map.low))
    const high = Math.max(...row.maps.map(map => map.high))
    return low === high ? String(low) : `${low} đến ${high}`
}
