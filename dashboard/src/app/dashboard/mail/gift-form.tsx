"use client"

import { type FormEvent, useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { GiftPicker } from "@/app/dashboard/mail/gift-picker"
import {
    CheckField,
    Field,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { ThingSearch } from "@/components/game-data/thing-search"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { confirmWithReason } from "@/lib/admin/reason-prompt"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { buildMailRequests, EMPTY_MAIL, type MailForm } from "@/lib/system-mail"
import { fetchAPI } from "@/services/api"

const SENDS_KEY = ["gift-sends"]

/** Sends one gift to one, several or all characters. A repeated try keeps the same marks, so nothing goes out twice. */
export function GiftForm() {
    const queryClient = useQueryClient()
    const batch = useRef("")
    const [form, setForm] = useState<MailForm>(EMPTY_MAIL)
    const send = useMutation({
        mutationFn: async (current: MailForm) => {
            batch.current ||= crypto.randomUUID()
            const requests = buildMailRequests(current, batch.current)
            const reason = await confirmWithReason("send_mail")
            for (const request of requests) {
                await fetchAPI(DASHBOARD_API_ENDPOINTS.mails, {
                    method: "POST",
                    body: JSON.stringify({ ...request, reason }),
                })
            }
            return requests.length
        },
        onSuccess: () => {
            batch.current = ""
            setForm(EMPTY_MAIL)
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: SENDS_KEY }),
    })

    function change(patch: Partial<MailForm>) {
        batch.current = ""
        send.reset()
        setForm(current => ({ ...current, ...patch }))
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        send.mutate(form)
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Gửi thư và quà</CardTitle>
            </CardHeader>
            <CardContent>
                <form className="space-y-5" onSubmit={handleSubmit}>
                    <div className="max-w-xs">
                        <Field id="mail-audience" label="Gửi cho">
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
                                <option value="list">Các nhân vật được chọn</option>
                                <option value="all">Mọi nhân vật</option>
                            </select>
                        </Field>
                    </div>
                    {form.audience === "list" ? (
                        <div className="space-y-2">
                            <ThingSearch
                                label="Thêm người nhận theo tên nhân vật"
                                path={DASHBOARD_API_ENDPOINTS.mailRecipients}
                                verb="Thêm"
                                onPick={found =>
                                    change({
                                        recipients: [
                                            ...form.recipients.filter(
                                                one => one.id !== found.id
                                            ),
                                            found,
                                        ],
                                    })
                                }
                            />
                            <ul className="flex flex-wrap gap-2">
                                {form.recipients.map(one => (
                                    <li key={one.id}>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            aria-label={`Bỏ người nhận ${one.name}`}
                                            onClick={() =>
                                                change({
                                                    recipients:
                                                        form.recipients.filter(
                                                            other =>
                                                                other.id !==
                                                                one.id
                                                        ),
                                                })
                                            }
                                        >
                                            {one.name} ({one.id}) ×
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    <Field id="mail-subject" label="Tiêu đề">
                        <Input
                            id="mail-subject"
                            value={form.subject}
                            onChange={event =>
                                change({ subject: event.target.value })
                            }
                        />
                    </Field>
                    <Field id="mail-text" label="Nội dung">
                        <Textarea
                            id="mail-text"
                            value={form.text}
                            onChange={event =>
                                change({ text: event.target.value })
                            }
                        />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <NumberField
                            id="mail-money"
                            label="Bạc"
                            value={form.money}
                            onChange={money => change({ money })}
                        />
                        <NumberField
                            id="mail-gold"
                            label="Vàng"
                            value={form.gold}
                            onChange={gold => change({ gold })}
                        />
                        <CheckField
                            label="Đồ khóa, không giao dịch được"
                            checked={form.isBound}
                            onChange={isBound => change({ isBound })}
                        />
                    </div>
                    <GiftPicker
                        gifts={form.gifts}
                        onChange={gifts => change({ gifts })}
                        onSubject={subject =>
                            form.subject ? undefined : change({ subject })
                        }
                    />
                    <Problem error={send.error} />
                    {send.isSuccess ? (
                        <p role="status">
                            Đã giao cho máy chủ {send.data} thư mỗi người. Xem
                            tiến độ ở bảng bên dưới.
                        </p>
                    ) : null}
                    <Button type="submit" disabled={send.isPending}>
                        {send.isPending ? "Đang gửi…" : "Gửi"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}
