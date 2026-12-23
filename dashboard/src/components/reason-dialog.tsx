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
                            Confirm: {action?.replaceAll("_", " ")}
                        </DialogTitle>
                        <DialogDescription>
                            This changes live player data. The reason is logged
                            with your account.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="admin-action-reason">
                            Reason (at least {MIN_REASON_LENGTH} characters)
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
                            Cancel
                        </Button>
                        <Button type="submit" disabled={!reason}>
                            Confirm
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
