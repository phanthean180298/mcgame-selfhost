import {
    boxItemAwardAllowsPersistedZeroAwardId,
    normalizeBoxItemAwardType,
} from "@/lib/box-item-awards"
import type { createAdminClient } from "@/lib/supabase/admin"

function asInt(value: unknown): number {
    const parsed = Math.trunc(Number(value))
    return Number.isFinite(parsed) ? parsed : 0
}

function awardKey(type: number, awardId: number): string {
    return `${normalizeBoxItemAwardType(type)}:${awardId}`
}

function canPersistAward(type: number, awardId: number): boolean {
    return awardId > 0 && !boxItemAwardAllowsPersistedZeroAwardId(type)
}

/** Names of rewards by awardKey. A reward without a name has no entry. */
export async function resolveAwardNames(
    supabase: ReturnType<typeof createAdminClient>,
    awards: Array<{ award_id: number; type: number }>
) {
    const nameMap = new Map<string, string>()
    if (awards.length === 0) return nameMap

    const itemIDs: number[] = []
    const equipmentIDs: number[] = []
    const petIDs: number[] = []
    const buffIDs: number[] = []
    const titleIDs: number[] = []
    const skillIDs: number[] = []

    for (const award of awards) {
        const awardId = asInt(award.award_id)
        const awardType = normalizeBoxItemAwardType(asInt(award.type))

        if (!canPersistAward(awardType, awardId)) continue

        switch (awardType) {
            case 12:
                petIDs.push(awardId)
                break
            case 19:
                equipmentIDs.push(awardId)
                break
            case 32:
                buffIDs.push(awardId)
                break
            case 33:
                titleIDs.push(awardId)
                break
            case 34:
                skillIDs.push(awardId)
                break
            case 29:
                itemIDs.push(awardId)
                break
            default:
                break
        }
    }

    const uniqueItemIDs = Array.from(new Set(itemIDs))
    const uniqueEquipmentIDs = Array.from(new Set(equipmentIDs))
    const uniquePetIDs = Array.from(new Set(petIDs))
    const uniqueBuffIDs = Array.from(new Set(buffIDs))
    const uniqueTitleIDs = Array.from(new Set(titleIDs))
    const uniqueSkillIDs = Array.from(new Set(skillIDs))

    const [
        itemResult,
        equipmentResult,
        petResult,
        buffResult,
        titleResult,
        skillResult,
    ] = await Promise.all([
        uniqueItemIDs.length > 0
            ? supabase
                  .from("vw_item_source")
                  .select("item_id, name")
                  .eq("template_table_id", 29)
                  .in("item_id", uniqueItemIDs)
            : Promise.resolve({ data: null, error: null }),
        uniqueEquipmentIDs.length > 0
            ? supabase
                  .from("vw_item_source")
                  .select("item_id, name")
                  .eq("template_table_id", 19)
                  .in("item_id", uniqueEquipmentIDs)
            : Promise.resolve({ data: null, error: null }),
        uniquePetIDs.length > 0
            ? supabase
                  .schema("data")
                  .from("data_tbl_creature")
                  .select("id, name")
                  .in("id", uniquePetIDs)
            : Promise.resolve({ data: null, error: null }),
        uniqueBuffIDs.length > 0
            ? supabase
                  .schema("data")
                  .from("data_tbl_buff")
                  .select("id, name")
                  .in("id", uniqueBuffIDs)
            : Promise.resolve({ data: null, error: null }),
        uniqueTitleIDs.length > 0
            ? supabase
                  .schema("data")
                  .from("data_tbl_title")
                  .select("id, n")
                  .in("id", uniqueTitleIDs)
            : Promise.resolve({ data: null, error: null }),
        uniqueSkillIDs.length > 0
            ? supabase
                  .schema("data")
                  .from("data_tbl_skill")
                  .select("id, name")
                  .in("id", uniqueSkillIDs)
            : Promise.resolve({ data: null, error: null }),
    ])

    if (itemResult.error) throw new Error(itemResult.error.message)
    if (equipmentResult.error) throw new Error(equipmentResult.error.message)
    if (petResult.error) throw new Error(petResult.error.message)
    if (buffResult.error) throw new Error(buffResult.error.message)
    if (titleResult.error) throw new Error(titleResult.error.message)
    if (skillResult.error) throw new Error(skillResult.error.message)

    for (const row of (itemResult.data || []) as Array<{
        item_id: number
        name: string
    }>) {
        nameMap.set(awardKey(29, asInt(row.item_id)), row.name)
    }
    for (const row of (equipmentResult.data || []) as Array<{
        item_id: number
        name: string
    }>) {
        nameMap.set(awardKey(19, asInt(row.item_id)), row.name)
    }
    for (const row of (petResult.data || []) as Array<{
        id: number
        name: string
    }>) {
        nameMap.set(awardKey(12, asInt(row.id)), row.name)
    }
    for (const row of (buffResult.data || []) as Array<{
        id: number
        name: string
    }>) {
        nameMap.set(awardKey(32, asInt(row.id)), row.name)
    }
    for (const row of (titleResult.data || []) as Array<{
        id: number
        n: string
    }>) {
        nameMap.set(awardKey(33, asInt(row.id)), row.n)
    }
    for (const row of (skillResult.data || []) as Array<{
        id: number
        name: string
    }>) {
        nameMap.set(awardKey(34, asInt(row.id)), row.name)
    }

    return nameMap
}
