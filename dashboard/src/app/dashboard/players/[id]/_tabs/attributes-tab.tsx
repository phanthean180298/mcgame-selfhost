"use client"

import {
    CharacterFieldForm,
    type CharacterField,
} from "../_components/character-field-form"

const BASE_FIELDS: CharacterField[] = [
    { key: "strength", label: "Lực", dtoKey: "attStrength" },
    { key: "agility", label: "Xảo", dtoKey: "attAgility" },
    { key: "stamina", label: "Nhẫn", dtoKey: "attStamina" },
    {
        key: "intelligence",
        label: "Trí",
        dtoKey: "attIntelligence",
    },
    { key: "spirit", label: "Thần", dtoKey: "attEnergy" },
    { key: "attrPoints", label: "Điểm thuộc tính", dtoKey: "attLastPoint" },
    { key: "hp", label: "HP hiện tại", dtoKey: "currentHp" },
    { key: "mp", label: "MP hiện tại", dtoKey: "currentMp" },
    { key: "sp", label: "SP hiện tại", dtoKey: "currentSp" },
]

const APTITUDE_FIELDS: CharacterField[] = [
    { key: "aptStrength", label: "Tư chất Lực", dtoKey: "aptStrength" },
    {
        key: "aptStrengthEvolution",
        label: "Tư chất Lực tiến hóa",
        dtoKey: "aptStrengthEvolution",
    },
    { key: "aptAgility", label: "Tư chất Xảo", dtoKey: "aptAgility" },
    {
        key: "aptAgilityEvolution",
        label: "Tư chất Xảo tiến hóa",
        dtoKey: "aptAgilityEvolution",
    },
    { key: "aptStamina", label: "Tư chất Nhẫn", dtoKey: "aptStamina" },
    {
        key: "aptStaminaEvolution",
        label: "Tư chất Nhẫn tiến hóa",
        dtoKey: "aptStaminaEvolution",
    },
    {
        key: "aptIntelligence",
        label: "Tư chất Trí",
        dtoKey: "aptIntelligence",
    },
    {
        key: "aptIntelligenceEvolution",
        label: "Tư chất Trí tiến hóa",
        dtoKey: "aptIntelligenceEvolution",
    },
    { key: "aptEnergy", label: "Tư chất Thần", dtoKey: "aptEnergy" },
    {
        key: "aptEnergyEvolution",
        label: "Tư chất Thần tiến hóa",
        dtoKey: "aptEnergyEvolution",
    },
]

export function AttributesTab({
    char,
    playerId,
}: {
    char: Record<string, unknown>
    playerId: number
}) {
    return (
        <div className="space-y-6">
            <CharacterFieldForm
                title="Thuộc tính"
                action="set_attributes"
                char={char}
                playerId={playerId}
                fields={BASE_FIELDS}
                columns={5}
                note="Stats are recalculated automatically after save."
            />
            <CharacterFieldForm
                title="Tư chất"
                action="set_attributes"
                char={char}
                playerId={playerId}
                fields={APTITUDE_FIELDS}
                columns={5}
            />
        </div>
    )
}
