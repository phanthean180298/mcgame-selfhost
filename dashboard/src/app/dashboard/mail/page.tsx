"use client"

import { type FormEvent, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { SentMails, type SentMail } from "@/app/dashboard/mail/sent-mails"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { confirmWithReason } from "@/lib/admin/reason-prompt"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { buildMailRequest, EMPTY_MAIL, type MailForm } from "@/lib/system-mail"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["system-mails"]
const SELECT_CLASS =
    "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"

type SendResult = { id: number; created: boolean }

export default function MailPage() {
    const queryClient = useQueryClient()
    const reference = useRef("")
    const [form, setForm] = useState<MailForm>(EMPTY_MAIL)
    const [problem, setProblem] = useState("")

    const sent = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () =>
            fetchAPI<{ mails: SentMail[] }>(DASHBOARD_API_ENDPOINTS.mails),
        refetchInterval: 10_000,
    })
    const send = useMutation({
        mutationFn: async (current: MailForm) => {
            reference.current ||= crypto.randomUUID()
            const built = buildMailRequest(current, reference.current)
            if ("problem" in built) throw new Error(built.problem)
            const reason = await confirmWithReason("send_mail")
            return fetchAPI<SendResult>(DASHBOARD_API_ENDPOINTS.mails, {
                method: "POST",
                body: JSON.stringify({ ...built.request, reason }),
            })
        },
        onSuccess: () => {
            reference.current = ""
            setForm(EMPTY_MAIL)
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
        },
        onError: error => setProblem(error.message),
    })

    function change(patch: Partial<MailForm>) {
        reference.current = ""
        setProblem("")
        send.reset()
        setForm(current => ({ ...current, ...patch }))
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setProblem("")
        send.mutate(form)
    }

    function field(name: "subject" | "money" | "gold" | "itemId" | "count", label: string) {
        const isText = name === "subject"
        return (
            <div className="space-y-1">
                <Label htmlFor={`mail-${name}`}>{label}</Label>
                <Input
                    id={`mail-${name}`}
                    inputMode={isText ? "text" : "numeric"}
                    value={form[name]}
                    onChange={event => change({ [name]: event.target.value })}
                />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>New system mail</CardTitle>
                </CardHeader>
                <CardContent>
                    <form className="space-y-4" onSubmit={handleSubmit}>
                        <div className="space-y-1">
                            <Label htmlFor="mail-audience">Send to</Label>
                            <select
                                id="mail-audience"
                                className={SELECT_CLASS}
                                value={form.audience}
                                onChange={event =>
                                    change({
                                        audience:
                                            event.target.value === "all"
                                                ? "all"
                                                : "list",
                                    })
                                }
                            >
                                <option value="list">Listed characters</option>
                                <option value="all">Every character</option>
                            </select>
                        </div>
                        {form.audience === "list" ? (
                            <div className="space-y-1">
                                <Label htmlFor="mail-recipients">
                                    Character IDs, separated by commas or lines
                                </Label>
                                <Textarea
                                    id="mail-recipients"
                                    value={form.recipients}
                                    onChange={event =>
                                        change({ recipients: event.target.value })
                                    }
                                />
                            </div>
                        ) : null}
                        {field("subject", "Subject")}
                        <div className="space-y-1">
                            <Label htmlFor="mail-text">Text</Label>
                            <Textarea
                                id="mail-text"
                                value={form.text}
                                onChange={event =>
                                    change({ text: event.target.value })
                                }
                            />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {field("money", "Money")}
                            {field("gold", "Gold")}
                            {field("itemId", "Item ID (empty for none)")}
                            {field("count", "Item count")}
                            <div className="space-y-1">
                                <Label htmlFor="mail-table">Item kind</Label>
                                <select
                                    id="mail-table"
                                    className={SELECT_CLASS}
                                    value={form.templateTableId}
                                    onChange={event =>
                                        change({
                                            templateTableId: event.target.value,
                                        })
                                    }
                                >
                                    <option value="29">Item</option>
                                    <option value="19">Equipment</option>
                                </select>
                            </div>
                            <label className="flex items-center gap-2 self-end pb-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.isBound}
                                    onChange={event =>
                                        change({ isBound: event.target.checked })
                                    }
                                />
                                Bound to the player
                            </label>
                        </div>
                        {problem ? (
                            <p role="alert" className="text-destructive">
                                {problem}
                            </p>
                        ) : null}
                        {send.isSuccess ? (
                            <p role="status">
                                {send.data.created
                                    ? `Mail ${send.data.id} is being delivered.`
                                    : `Mail ${send.data.id} was already sent. Nothing was sent twice.`}
                            </p>
                        ) : null}
                        <Button type="submit" disabled={send.isPending}>
                            {send.isPending ? "Sending…" : "Send mail"}
                        </Button>
                    </form>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Sent system mail</CardTitle>
                </CardHeader>
                <CardContent>
                    {sent.isLoading ? <p role="status">Loading mail…</p> : null}
                    {sent.error ? (
                        <p role="alert" className="text-destructive">
                            {sent.error.message}
                        </p>
                    ) : null}
                    {sent.data ? <SentMails mails={sent.data.mails} /> : null}
                </CardContent>
            </Card>
        </div>
    )
}
