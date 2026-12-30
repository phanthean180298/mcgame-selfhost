"use client"

import { useState } from "react"

import { Input } from "@/components/ui/input"

/** A number inside a table. An empty field counts as not a number, so the page can refuse it. */
export function NumberCell({
    label,
    value,
    isWhole,
    low,
    high,
    onChange,
}: {
    label: string
    value: number
    isWhole: boolean
    low: number
    high: number
    onChange: (value: number) => void
}) {
    const [text, setText] = useState<string | null>(null)
    return (
        <Input
            aria-label={label}
            className="w-32 text-right tabular-nums"
            type="number"
            min={low}
            max={high}
            step={isWhole ? 1 : "any"}
            value={text ?? (Number.isNaN(value) ? "" : value)}
            onChange={event => {
                setText(event.target.value)
                onChange(
                    event.target.value === ""
                        ? Number.NaN
                        : Number(event.target.value)
                )
            }}
            onBlur={() => setText(null)}
        />
    )
}
