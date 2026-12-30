"use client"

import { useState } from "react"

import { Field } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    MAX_SPOTS,
    type NpcSpot,
    parseSpot,
    spotsOfMap,
    toggleSpot,
} from "@/lib/npc-week"
import type { NpcRow } from "@/lib/npcs"

/** The map as a plain board: the places the game data knows as free to stand on, and the chosen ones. */
export function SpotPicker({
    row,
    spots,
    onChange,
}: {
    row: NpcRow
    spots: NpcSpot[]
    onChange: (spots: NpcSpot[]) => void
}) {
    const [typed, setTyped] = useState("")
    const spot = parseSpot(typed)
    const isInside =
        spot !== null && spot[0] <= row.map_width && spot[1] <= row.map_height
    const isFull = spots.length >= MAX_SPOTS
    const isChosen = ([x, y]: NpcSpot) =>
        spots.some(one => one[0] === x && one[1] === y)
    const known = spotsOfMap(row.map_spots)
    const dots = [
        ...known,
        ...spots.filter(
            one => !known.some(([x, y]) => x === one[0] && y === one[1])
        ),
    ]
    const size = Math.max(row.map_width, row.map_height) / 60

    function toggle(one: NpcSpot) {
        if (isChosen(one) || !isFull) onChange(toggleSpot(spots, one))
    }

    return (
        <fieldset className="space-y-3">
            <legend className="text-sm font-medium">
                Vị trí trên {row.map_name}
            </legend>
            <p className="text-sm text-muted-foreground">
                Bấm vào chấm để chọn hoặc bỏ. Chọn một chỗ thì NPC luôn đứng đó,
                chọn nhiều chỗ thì mỗi lần hiện đứng ở một trong các chỗ đã
                chọn. Không chọn chỗ nào thì theo ô ngẫu nhiên ở dưới. Các chấm
                là chỗ đứng được theo dữ liệu game.
            </p>
            <svg
                viewBox={`${-size} ${-size} ${row.map_width + 2 * size} ${row.map_height + 2 * size}`}
                className="w-full max-w-xl rounded-md border border-border bg-muted"
                role="group"
                aria-label={`Các chỗ đứng trên ${row.map_name}`}
            >
                {dots.map(one => (
                    <circle
                        key={one.join(",")}
                        cx={one[0]}
                        cy={one[1]}
                        r={size}
                        role="checkbox"
                        tabIndex={0}
                        aria-checked={isChosen(one)}
                        aria-label={one.join(", ")}
                        className={`cursor-pointer stroke-foreground focus-visible:outline-2 focus-visible:outline-ring ${isChosen(one) ? "fill-primary" : "fill-background"}`}
                        strokeWidth={size / 5}
                        onClick={() => toggle(one)}
                        onKeyDown={event => {
                            if (event.key !== " " && event.key !== "Enter") {
                                return
                            }
                            event.preventDefault()
                            toggle(one)
                        }}
                    >
                        <title>{one.join(", ")}</title>
                    </circle>
                ))}
            </svg>
            <div className="flex flex-wrap items-end gap-4">
                <Field
                    id="npc-spot"
                    label={`Chỗ khác, nhập x, y (tối đa ${row.map_width}, ${row.map_height})`}
                >
                    <Input
                        id="npc-spot"
                        value={typed}
                        placeholder="610, 1210"
                        onChange={event => setTyped(event.target.value)}
                    />
                </Field>
                <Button
                    type="button"
                    variant="outline"
                    disabled={!spot || !isInside || isChosen(spot) || isFull}
                    onClick={() => {
                        if (spot) toggle(spot)
                        setTyped("")
                    }}
                >
                    Thêm chỗ này
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={spots.length === 0}
                    onClick={() => onChange([])}
                >
                    Bỏ hết
                </Button>
            </div>
            <p className="text-sm">
                {spots.length === 0
                    ? "Chưa chọn chỗ nào."
                    : `Đã chọn: ${spots.map(one => one.join(", ")).join("; ")}`}
            </p>
        </fieldset>
    )
}
