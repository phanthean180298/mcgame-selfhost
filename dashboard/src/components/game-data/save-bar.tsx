"use client"

import type { ReactNode } from "react"

import { Field } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Reason, save and discard under a table that is being edited. */
export function SaveBar({
    id,
    reason,
    isChanged,
    canSave = true,
    isBusy,
    onReason,
    onSave,
    onDiscard,
    children,
}: {
    id: string
    reason: string
    isChanged: boolean
    /** False while something in the table is wrong. */
    canSave?: boolean
    isBusy: boolean
    onReason: (reason: string) => void
    onSave: () => void
    onDiscard: () => void
    children?: ReactNode
}) {
    return (
        <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
                <Field id={id} label="Lý do sửa">
                    <Input
                        id={id}
                        maxLength={300}
                        value={reason}
                        onChange={event => onReason(event.target.value)}
                    />
                </Field>
            </div>
            <Button
                type="button"
                disabled={!isChanged || !canSave || isBusy}
                onClick={onSave}
            >
                {isBusy ? "Đang lưu…" : "Lưu"}
            </Button>
            <Button
                type="button"
                variant="outline"
                disabled={!isChanged || isBusy}
                onClick={onDiscard}
            >
                Bỏ phần đang sửa
            </Button>
            {children}
        </div>
    )
}
