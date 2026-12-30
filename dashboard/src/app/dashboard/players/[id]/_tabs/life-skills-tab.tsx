"use client"

import {
    CharacterFieldForm,
    type CharacterField,
} from "../_components/character-field-form"

const FIELDS: CharacterField[] = [
    { key: "cookDex", label: "Độ khéo nấu ăn", dtoKey: "cookDex" },
    { key: "fishDex", label: "Độ khéo câu cá", dtoKey: "fishDex" },
    { key: "herbDex", label: "Độ khéo hái thuốc", dtoKey: "herbDex" },
    { key: "medicineDex", label: "Độ khéo chế thuốc", dtoKey: "medicineDex" },
    { key: "plantDex", label: "Độ khéo trồng trọt", dtoKey: "plantDex" },
]

export function LifeSkillsTab({
    char,
    playerId,
}: {
    char: Record<string, unknown>
    playerId: number
}) {
    return (
        <CharacterFieldForm
            title="Kỹ năng sống"
            action="set_life_skills"
            char={char}
            playerId={playerId}
            fields={FIELDS}
            columns={5}
        />
    )
}
