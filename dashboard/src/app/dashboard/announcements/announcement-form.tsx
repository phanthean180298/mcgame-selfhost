"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    type AnnouncementKind,
    KIND_LABELS,
    LEAST_REPEAT_MINUTES,
    MAX_BODY,
    textProblem,
} from "@/lib/announcements"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fromVietnamInput } from "@/lib/donate"
import { fetchAPI } from "@/services/api"

const EMPTY = {
    kind: "middle" as AnnouncementKind,
    body: "",
    sendAt: "",
    isRepeated: false,
    everyMinutes: 60,
    until: "",
}

/** Where the text appears, drawn plainly: the game's own font and colours are not copied here. */
function Preview({ kind, body }: { kind: AnnouncementKind; body: string }) {
    const text = body.trim() || "Nội dung thông báo"
    const place = kind === "chat" ? "items-end justify-start" : "items-center justify-center"
    return (
        <figure className="space-y-1">
            <figcaption className="text-sm text-muted-foreground">
                Xem trước vị trí. Màu và cỡ chữ trong game có thể khác.
            </figcaption>
            <div
                className={`flex h-36 max-w-lg rounded-md border bg-muted p-3 ${place}`}
            >
                <p className="max-w-full rounded bg-background px-3 py-1 text-sm break-words">
                    {kind === "chat" ? `[Hệ thống] ${text}` : text}
                </p>
            </div>
        </figure>
    )
}

export function AnnouncementForm({ queryKey }: { queryKey: string[] }) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(EMPTY)
    const change = (patch: Partial<typeof EMPTY>) =>
        setForm(current => ({ ...current, ...patch }))
    const isLogin = form.kind === "login"
    const isRepeated = form.isRepeated && !isLogin
    const hasEnd = isLogin || isRepeated
    const problem = form.body ? textProblem(form.body) : null

    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.announcements, {
                method: "POST",
                body: JSON.stringify({
                    kind: form.kind,
                    body: form.body,
                    send_at: fromVietnamInput(form.sendAt),
                    every_minutes: isRepeated ? form.everyMinutes : null,
                    until: hasEnd ? fromVietnamInput(form.until) : null,
                }),
            }),
        onSuccess: () => {
            setForm(EMPTY)
            void queryClient.invalidateQueries({ queryKey })
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field id="news-kind" label="Hiện ở đâu">
                    <select
                        id="news-kind"
                        className={SELECT_CLASS}
                        value={form.kind}
                        onChange={event =>
                            change({
                                kind: event.target.value as AnnouncementKind,
                            })
                        }
                    >
                        {Object.entries(KIND_LABELS).map(([kind, label]) => (
                            <option key={kind} value={kind}>
                                {label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field
                    id="news-time"
                    label="Giờ gửi (giờ Việt Nam), để trống là gửi ngay"
                >
                    <Input
                        id="news-time"
                        type="datetime-local"
                        value={form.sendAt}
                        onChange={event =>
                            change({ sendAt: event.target.value })
                        }
                    />
                </Field>
            </div>
            <Field
                id="news-body"
                label={`Nội dung, còn ${MAX_BODY - [...form.body.trim()].length} ký tự`}
            >
                <Input
                    id="news-body"
                    required
                    value={form.body}
                    aria-invalid={problem !== null}
                    onChange={event => change({ body: event.target.value })}
                />
            </Field>
            {problem ? (
                <p role="alert" className="text-sm text-destructive">
                    {problem}
                </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-3">
                {isLogin ? null : (
                    <CheckField
                        label="Lặp lại"
                        checked={form.isRepeated}
                        onChange={value => change({ isRepeated: value })}
                    />
                )}
                {isRepeated ? (
                    <NumberField
                        id="news-every"
                        label={`Cách nhau bao nhiêu phút, ít nhất ${LEAST_REPEAT_MINUTES}`}
                        value={form.everyMinutes}
                        onChange={everyMinutes => change({ everyMinutes })}
                    />
                ) : null}
                {hasEnd ? (
                    <Field id="news-until" label="Kết thúc (giờ Việt Nam)">
                        <Input
                            id="news-until"
                            type="datetime-local"
                            required
                            value={form.until}
                            onChange={event =>
                                change({ until: event.target.value })
                            }
                        />
                    </Field>
                ) : null}
            </div>
            <Preview kind={form.kind} body={form.body} />
            <Problem error={save.error} />
            <Button type="submit" disabled={save.isPending || problem !== null}>
                {form.sendAt ? "Hẹn giờ" : "Gửi ngay"}
            </Button>
            {save.isSuccess ? (
                <p role="status" className="text-sm">
                    Đã lưu. Xem danh sách bên dưới để biết máy chủ game đã gửi
                    hay chưa.
                </p>
            ) : null}
        </form>
    )
}
