"use client"

import {
    CharacterFieldForm,
    type CharacterField,
} from "../_components/character-field-form"

const FIELDS: CharacterField[] = [
    { key: "bagSlotNum", label: "Số ô túi", dtoKey: "bagSlotNum" },
    { key: "bankSlotNum", label: "Số ô kho", dtoKey: "bankSlotNum" },
    { key: "petSlots", label: "Số ô pet", dtoKey: "petSlots" },
    { key: "tempBagSlots", label: "Số ô túi tạm", dtoKey: "tempBagSlots" },
    {
        key: "mxTempBagSlots",
        label: "Số ô túi tạm tối đa",
        dtoKey: "mxTempBagSlots",
    },
]

export function ResourcesTab({
    char,
    playerId,
}: {
    char: Record<string, unknown>
    playerId: number
}) {
    const bagSlots = Number(char.bagSlots ?? char.bagSlotsBase ?? 0)
    const bankSlots = Number(char.bankSlots ?? char.bankSlotsBase ?? 0)

    return (
        <CharacterFieldForm
            title="Tài nguyên"
            action="set_resources"
            char={char}
            playerId={playerId}
            fields={FIELDS}
            columns={5}
            description="Ô túi gồm trang 1 đến 7, ô kho gồm trang 1 đến 5. Ô trống giữ nguyên."
            note={`Each bag or bank count equals 30 slots. Bag pages 8 and 9 stay as the default quest and pet pages. Current totals: bag ${bagSlots}, bank ${bankSlots}.`}
        />
    )
}
