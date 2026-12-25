"use client"

import type { ReactNode } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export const SELECT_CLASS =
    "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"

export function Field({
    id,
    label,
    children,
}: {
    id: string
    label: string
    children: ReactNode
}) {
    return (
        <div className="space-y-1">
            <Label htmlFor={id}>{label}</Label>
            {children}
        </div>
    )
}

/** Whole numbers. An empty field is 0, and the server checks the limits. */
export function NumberField({
    id,
    label,
    value,
    onChange,
}: {
    id: string
    label: string
    value: number
    onChange: (value: number) => void
}) {
    return (
        <Field id={id} label={label}>
            <Input
                id={id}
                inputMode="numeric"
                value={value === 0 ? "" : value.toLocaleString("vi-VN")}
                placeholder="0"
                onChange={event =>
                    onChange(Number(event.target.value.replace(/\D/g, "")))
                }
            />
        </Field>
    )
}

export function ItemTypeField({
    id,
    value,
    onChange,
}: {
    id: string
    value: number
    onChange: (value: number) => void
}) {
    return (
        <Field id={id} label="Loại">
            <select
                id={id}
                className={SELECT_CLASS}
                value={value}
                onChange={event => onChange(Number(event.target.value))}
            >
                <option value={1}>Vật phẩm</option>
                <option value={2}>Trang bị</option>
            </select>
        </Field>
    )
}

export function CheckField({
    label,
    checked,
    onChange,
}: {
    label: string
    checked: boolean
    onChange: (value: boolean) => void
}) {
    return (
        <label className="flex min-h-9 items-center gap-2 self-end text-sm">
            <input
                type="checkbox"
                checked={checked}
                onChange={event => onChange(event.target.checked)}
            />
            {label}
        </label>
    )
}

export function Problem({ error }: { error: Error | null }) {
    return error ? (
        <p role="alert" className="text-destructive">
            {error.message}
        </p>
    ) : null
}

export function formatNumber(value: number): string {
    return Number(value).toLocaleString("vi-VN")
}

export function formatTime(value: string): string {
    return new Date(value).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
    })
}
