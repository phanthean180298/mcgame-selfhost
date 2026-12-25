"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { Field, formatTime, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fromVietnamInput } from "@/lib/donate"
import { type Boost, MAX_RATE } from "@/lib/events"
import { fetchAPI } from "@/services/api"

const RATES = [
    { name: "exp_rate", label: "Kinh nghiệm" },
    { name: "drop_rate", label: "Đồ rơi" },
    { name: "gold_rate", label: "Bạc từ trận đấu" },
] as const

function describe(boost: Boost): string {
    return RATES.filter(rate => Number(boost[rate.name]) > 1)
        .map(rate => `${rate.label} x${Number(boost[rate.name])}`)
        .join(", ")
}

export function Boosts({ boosts, now }: { boosts: Boost[]; now: number }) {
    const queryClient = useQueryClient()
    const [isOpen, setIsOpen] = useState(false)
    const refresh = () =>
        void queryClient.invalidateQueries({ queryKey: ["events"] })
    const add = useMutation({
        mutationFn: (form: FormData) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.eventBoosts, {
                method: "POST",
                body: JSON.stringify({
                    ...Object.fromEntries(
                        RATES.map(rate => [
                            rate.name,
                            Number(form.get(rate.name)),
                        ])
                    ),
                    starts_at: fromVietnamInput(String(form.get("starts_at"))),
                    ends_at: fromVietnamInput(String(form.get("ends_at"))),
                    note: form.get("note"),
                }),
            }),
        onSuccess: () => {
            setIsOpen(false)
            refresh()
        },
    })
    const cancel = useMutation({
        mutationFn: (id: number) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.eventBoosts, {
                method: "DELETE",
                body: JSON.stringify({ id }),
            }),
        onSettled: refresh,
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        add.mutate(new FormData(event.currentTarget))
    }

    return (
        <div className="space-y-4">
            {boosts.length === 0 ? (
                <p className="text-muted-foreground">
                    Chưa hẹn hệ số nào. Đang dùng mức thường.
                </p>
            ) : (
                <ul className="space-y-2">
                    {boosts.map(boost => (
                        <li
                            key={boost.id}
                            className="flex flex-wrap items-center gap-3"
                        >
                            <span>
                                <strong>{describe(boost)}</strong>{" "}
                                {formatTime(boost.starts_at)} đến{" "}
                                {formatTime(boost.ends_at)}
                                {Date.parse(boost.starts_at) <= now
                                    ? " (đang chạy)"
                                    : ""}
                                {boost.note ? `. ${boost.note}` : ""}
                            </span>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={cancel.isPending}
                                onClick={() => cancel.mutate(boost.id)}
                            >
                                Hủy hệ số
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <Problem error={cancel.error} />
            {isOpen ? (
                <form
                    className="grid gap-4 sm:grid-cols-3"
                    onSubmit={handleSubmit}
                >
                    {RATES.map(rate => (
                        <Field
                            key={rate.name}
                            id={rate.name}
                            label={`${rate.label} (1 = như thường)`}
                        >
                            <Input
                                id={rate.name}
                                name={rate.name}
                                type="number"
                                min={1}
                                max={MAX_RATE}
                                step={0.1}
                                defaultValue={1}
                                required
                            />
                        </Field>
                    ))}
                    <Field id="starts_at" label="Bắt đầu (giờ Việt Nam)">
                        <Input
                            id="starts_at"
                            name="starts_at"
                            type="datetime-local"
                            required
                        />
                    </Field>
                    <Field id="ends_at" label="Kết thúc (giờ Việt Nam)">
                        <Input
                            id="ends_at"
                            name="ends_at"
                            type="datetime-local"
                            required
                        />
                    </Field>
                    <Field id="note" label="Ghi chú">
                        <Input id="note" name="note" maxLength={200} />
                    </Field>
                    <div className="space-y-2 sm:col-span-3">
                        <Problem error={add.error} />
                        <div className="flex gap-2">
                            <Button type="submit" disabled={add.isPending}>
                                Hẹn giờ
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsOpen(false)}
                            >
                                Hủy
                            </Button>
                        </div>
                    </div>
                </form>
            ) : (
                <Button onClick={() => setIsOpen(true)}>Hẹn hệ số</Button>
            )}
        </div>
    )
}
