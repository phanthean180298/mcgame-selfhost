"use client"

import { type FormEvent, useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
    ACTION_LABELS,
    MAX_REASON_LENGTH,
    MIN_REASON_LENGTH,
    normalizeReason,
} from "@/lib/admin/policy"
import { registerReasonAsker } from "@/lib/admin/reason-prompt"

export function ReasonDialog() {
    const [action, setAction] = useState<string | null>(null)
    const [text, setText] = useState("")
    const resolveRef = useRef<((reason: string | null) => void) | null>(null)

    useEffect(
        () =>
            registerReasonAsker(
                nextAction =>
                    new Promise(resolve => {
                        resolveRef.current?.(null)
                        resolveRef.current = resolve
                        setText("")
                        setAction(nextAction)
                    })
            ),
        []
    )

    function close(reason: string | null) {
        resolveRef.current?.(reason)
        resolveRef.current = null
        setAction(null)
    }

    const reason = normalizeReason(text)

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        event.stopPropagation()
        if (reason) close(reason)
    }

    return (
        <Dialog
            open={action !== null}
            onOpenChange={isOpen => {
                if (!isOpen) close(null)
            }}
        >
            <DialogContent>
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>
                            {action ? (ACTION_LABELS[action] ?? action) : ""}
                        </DialogTitle>
                        <DialogDescription>
                            Việc này đổi dữ liệu thật của người chơi. Lý do được
                            ghi lại cùng tài khoản quản trị.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="admin-action-reason">
                            Lý do (ít nhất {MIN_REASON_LENGTH} ký tự)
                        </Label>
                        <Textarea
                            id="admin-action-reason"
                            value={text}
                            onChange={event => setText(event.target.value)}
                            maxLength={MAX_REASON_LENGTH}
                            autoFocus
                            required
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => close(null)}
                        >
                            Hủy
                        </Button>
                        <Button type="submit" disabled={!reason}>
                            Xác nhận
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
