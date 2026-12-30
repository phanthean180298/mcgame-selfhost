"use client"

import {
    CharacterFieldForm,
    type CharacterField,
} from "../_components/character-field-form"

const FIELDS: CharacterField[] = [
    { key: "bagSlotNum", label: "Số trang túi", dtoKey: "bagSlotNum" },
    { key: "bankSlotNum", label: "Số trang kho", dtoKey: "bankSlotNum" },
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
            note={`Mỗi trang túi hoặc kho là 30 ô. Trang túi 8 và 9 luôn là trang nhiệm vụ và pet. Hiện có: túi ${bagSlots} ô, kho ${bankSlots} ô.`}
        />
    )
}
