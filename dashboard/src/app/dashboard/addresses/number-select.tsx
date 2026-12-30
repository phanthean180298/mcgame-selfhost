"use client"

import { Field, SELECT_CLASS } from "@/components/donate/form-parts"

export function NumberSelect({
    id,
    label,
    value,
    options,
    unit,
    onChange,
}: {
    id: string
    label: string
    value: number
    options: readonly number[]
    unit: string
    onChange: (value: number) => void
}) {
    return (
        <div className="w-48">
            <Field id={id} label={label}>
                <select
                    id={id}
                    className={SELECT_CLASS}
                    value={value}
                    onChange={event => onChange(Number(event.target.value))}
                >
                    {options.map(option => (
                        <option key={option} value={option}>
                            {option} {unit}
                        </option>
                    ))}
                </select>
            </Field>
        </div>
    )
}
