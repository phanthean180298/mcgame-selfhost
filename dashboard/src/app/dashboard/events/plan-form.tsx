"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    NumberField,
    Problem,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    checkPlan,
    clockText,
    DAY_NAMES,
    dayNumber,
    type EventRow,
    overlapsOf,
    parseClocks,
} from "@/lib/events"
import { fetchAPI } from "@/services/api"

const WEEK = [1, 2, 3, 4, 5, 6, 0]

function DateField({
    id,
    label,
    value,
    onChange,
}: {
    id: string
    label: string
    value: string | null
    onChange: (value: string | null) => void
}) {
    return (
        <Field id={id} label={label}>
            <Input
                id={id}
                type="date"
                value={value ?? ""}
                onChange={event => onChange(event.target.value || null)}
            />
        </Field>
    )
}

export function PlanForm({
    row,
    rows,
    now,
    onDone,
}: {
    row: EventRow
    rows: EventRow[]
    now: number
    onDone: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(row)
    const [opensText, setOpensText] = useState(
        row.opens.map(clockText).join(", ")
    )
    const change = (patch: Partial<EventRow>) =>
        setForm(current => ({ ...current, ...patch }))

    const checked = checkPlan(
        { ...form, opens: parseClocks(opensText) ?? [] },
        row
    )
    const overlaps =
        "value" in checked
            ? overlapsOf(
                  { ...row, ...checked.value, live_from: null, stopped_at: null },
                  rows,
                  dayNumber(now)
              )
            : []

    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.events, {
                method: "PUT",
                body: JSON.stringify({
                    code: row.code,
                    plan: "value" in checked ? checked.value : null,
                }),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["events"] })
            onDone()
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    return (
        <form
            className="space-y-4 rounded-md border border-border p-4"
            onSubmit={handleSubmit}
        >
            <h3 className="font-medium">Sửa giờ: {row.name}</h3>
            <fieldset>
                <legend className="text-sm font-medium">
                    Ngày trong tuần
                </legend>
                <div className="flex flex-wrap gap-4">
                    {WEEK.map(day => (
                        <CheckField
                            key={day}
                            label={DAY_NAMES[day]}
                            checked={form.days.includes(day)}
                            onChange={isOn =>
                                change({
                                    days: isOn
                                        ? [...form.days, day]
                                        : form.days.filter(one => one !== day),
                                })
                            }
                        />
                    ))}
                </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-3">
                <Field
                    id="plan-opens"
                    label={
                        row.max_opens > 1
                            ? `Giờ mở, cách nhau bằng dấu phẩy (tối đa ${row.max_opens})`
                            : "Giờ mở"
                    }
                >
                    <Input
                        id="plan-opens"
                        value={opensText}
                        onChange={event => setOpensText(event.target.value)}
                    />
                </Field>
                <NumberField
                    id="plan-length"
                    label={`Kéo dài (phút, ít nhất ${row.min_minutes})`}
                    value={form.length_minutes}
                    onChange={length_minutes => change({ length_minutes })}
                />
                <NumberField
                    id="plan-weeks"
                    label="Mấy tuần một lần"
                    value={form.every_weeks}
                    onChange={every_weeks => change({ every_weeks })}
                />
                {form.every_weeks > 1 ? (
                    <DateField
                        id="plan-first"
                        label="Một ngày thuộc tuần có sự kiện"
                        value={form.first_day}
                        onChange={first_day => change({ first_day })}
                    />
                ) : null}
                <DateField
                    id="plan-from"
                    label="Từ ngày (để trống nếu không giới hạn)"
                    value={form.from_date}
                    onChange={from_date => change({ from_date })}
                />
                <DateField
                    id="plan-until"
                    label="Đến hết ngày"
                    value={form.until_date}
                    onChange={until_date => change({ until_date })}
                />
            </div>
            {row.note ? (
                <p className="text-sm text-muted-foreground">
                    Trong giờ mở: {row.note}.
                </p>
            ) : null}
            {"problem" in checked ? (
                <p role="status" className="text-sm text-destructive">
                    {checked.problem}
                </p>
            ) : null}
            {overlaps.length > 0 ? (
                <p role="status" className="text-sm">
                    <strong>Trùng giờ với:</strong> {overlaps.join(", ")}. Vẫn
                    lưu được.
                </p>
            ) : null}
            <Problem error={save.error} />
            <div className="flex gap-2">
                <Button
                    type="submit"
                    disabled={save.isPending || "problem" in checked}
                >
                    Lưu
                </Button>
                <Button type="button" variant="outline" onClick={onDone}>
                    Hủy
                </Button>
            </div>
        </form>
    )
}
