"use client"

import { type FormEvent, useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { APP_ROUTES } from "@/lib/routes"
import { createClient } from "@/lib/supabase/client"

type Factor = { id: string; qrCode?: string; secret?: string }

/** Returns the verified authenticator, or starts enrolling a new one. */
async function loadFactor(): Promise<Factor> {
    const { mfa } = createClient().auth
    const { data, error } = await mfa.listFactors()
    if (error) throw error

    const verified = data.totp[0]
    if (verified) return { id: verified.id }

    const unfinished = data.all.filter(
        factor =>
            factor.factor_type === "totp" && factor.status === "unverified"
    )
    for (const factor of unfinished) {
        await mfa.unenroll({ factorId: factor.id })
    }

    const enrolled = await mfa.enroll({ factorType: "totp" })
    if (enrolled.error) throw enrolled.error
    return {
        id: enrolled.data.id,
        qrCode: enrolled.data.totp.qr_code,
        secret: enrolled.data.totp.secret,
    }
}

function toMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Two-step verification failed"
}

export function MfaForm() {
    const [factor, setFactor] = useState<Factor | null>(null)
    const [code, setCode] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const hasStarted = useRef(false)

    useEffect(() => {
        if (hasStarted.current) return
        hasStarted.current = true
        loadFactor()
            .then(setFactor)
            .catch((err: unknown) => setError(toMessage(err)))
    }, [])

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!factor) return
        setIsSubmitting(true)
        setError(null)

        try {
            const { error: verifyError } =
                await createClient().auth.mfa.challengeAndVerify({
                    factorId: factor.id,
                    code: code.trim(),
                })
            if (verifyError) throw verifyError
            window.location.assign(APP_ROUTES.dashboard)
        } catch (err) {
            setError(toMessage(err))
            setIsSubmitting(false)
        }
    }

    return (
        <Card className="w-full max-w-md">
            <CardHeader>
                <CardTitle className="text-2xl">
                    Two-step verification
                </CardTitle>
                <CardDescription>
                    {factor?.qrCode
                        ? "Scan this code with an authenticator app, then enter the 6 digits it shows."
                        : "Enter the 6 digits from your authenticator app."}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
                {factor?.qrCode ? (
                    <div className="space-y-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={factor.qrCode}
                            alt="Authenticator QR code"
                            width={192}
                            height={192}
                            className="mx-auto rounded-md bg-white p-2"
                        />
                        <p className="break-all text-center font-mono text-sm text-muted-foreground">
                            {factor.secret}
                        </p>
                    </div>
                ) : null}
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <div className="space-y-2">
                        <Label htmlFor="mfa-code">Code</Label>
                        <Input
                            id="mfa-code"
                            value={code}
                            onChange={event => setCode(event.target.value)}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            pattern="[0-9]{6}"
                            maxLength={6}
                            required
                        />
                    </div>
                    {error ? (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    ) : null}
                    <Button
                        type="submit"
                        className="w-full"
                        disabled={!factor || isSubmitting}
                    >
                        {isSubmitting ? "Checking..." : "Verify"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}
