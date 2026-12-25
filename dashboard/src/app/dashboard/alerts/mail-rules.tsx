"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { CheckField, Field, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    KIND_LABELS,
    mailProblem,
    type MailRule,
    mailState,
} from "@/lib/watch"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["alert-mails"]

function MailRuleForm({ start }: { start: MailRule }) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(start)
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.alertMails, {
                method: "PUT",
                body: JSON.stringify(form),
            }),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })
    const problem = mailProblem(form)
    const change = (patch: Partial<MailRule>) => {
        save.reset()
        setForm(current => ({ ...current, ...patch }))
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!problem) save.mutate()
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>{KIND_LABELS[start.kind]}</CardTitle>
                <p className="text-sm text-muted-foreground">
                    {mailState(start, new Date())}
                </p>
            </CardHeader>
            <CardContent>
                <form className="space-y-4" onSubmit={handleSubmit}>
                    <Field id={`subject-${start.kind}`} label="Tiêu đề">
                        <Input
                            id={`subject-${start.kind}`}
                            value={form.subject}
                            onChange={event =>
                                change({ subject: event.target.value })
                            }
                        />
                    </Field>
                    <Field id={`body-${start.kind}`} label="Nội dung">
                        <Textarea
                            id={`body-${start.kind}`}
                            rows={7}
                            value={form.body}
                            onChange={event =>
                                change({ body: event.target.value })
                            }
                        />
                    </Field>
                    <CheckField
                        label="Tự gửi thư loại này"
                        checked={form.is_enabled}
                        onChange={is_enabled => change({ is_enabled })}
                    />
                    {problem ? (
                        <p role="alert" className="text-sm text-destructive">
                            {problem}
                        </p>
                    ) : null}
                    <Problem error={save.error} />
                    <div className="flex items-center gap-3">
                        <Button
                            type="submit"
                            disabled={save.isPending || problem !== null}
                        >
                            Lưu
                        </Button>
                        {save.isSuccess ? (
                            <span role="status" className="text-sm">
                                Đã lưu
                            </span>
                        ) : null}
                    </div>
                </form>
            </CardContent>
        </Card>
    )
}

export function MailRules() {
    const rules = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () =>
            fetchAPI<{ rows: MailRule[] }>(DASHBOARD_API_ENDPOINTS.alertMails),
    })
    return (
        <section className="space-y-4" aria-labelledby="alert-mails">
            <div className="space-y-1">
                <h2 id="alert-mails" className="text-lg font-semibold">
                    Thư nhắc nhở tự động
                </h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Chữ {"{ten}"} được thay bằng tên nhân vật. Đừng ghi IP hay
                    tên tài khoản khác vào thư. Thư gửi tới nhân vật chơi gần
                    nhất của tài khoản.
                </p>
            </div>
            <Problem error={rules.error} />
            <div className="grid gap-4 lg:grid-cols-2">
                {rules.data?.rows.map(rule => (
                    <MailRuleForm key={rule.kind} start={rule} />
                ))}
            </div>
        </section>
    )
}
