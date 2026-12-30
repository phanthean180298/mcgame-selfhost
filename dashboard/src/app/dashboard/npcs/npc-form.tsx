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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { clockText, type EventRow, parseClocks } from "@/lib/events"
import {
    checkNpcPlan,
    MODE_NAMES,
    type NpcMode,
    type NpcPlan,
    type NpcRow,
} from "@/lib/npcs"
import { draftsOf, type NpcSpot, slotsOf } from "@/lib/npc-week"
import { fetchAPI } from "@/services/api"

import { SpotPicker } from "./spot-picker"
import { WeekSlots } from "./week-slots"

export function NpcForm({
    ids,
    title,
    start,
    row,
    events,
    onDone,
}: {
    ids: number[]
    title: string
    start: NpcPlan
    /** The one person being changed, whose places can be chosen. */
    row?: NpcRow
    events: EventRow[]
    onDone: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(start)
    const [openText, setOpenText] = useState(clockText(start.open_minute))
    const [slots, setSlots] = useState(draftsOf(start.slots))
    const [spots, setSpots] = useState<NpcSpot[]>(row?.spots ?? [])
    const change = (patch: Partial<NpcPlan>) =>
        setForm(current => ({ ...current, ...patch }))

    const plan = {
        ...form,
        open_minute: parseClocks(openText)?.[0] ?? -1,
        slots: slotsOf(slots),
    }
    const checked = checkNpcPlan(plan)
    const event = events.find(one => one.code === form.event_code)

    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.npcs, {
                method: "PUT",
                body: JSON.stringify({
                    npcs: ids,
                    plan,
                    spots: row ? spots : undefined,
                }),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["npcs"] })
            onDone()
        },
    })

    function handleSubmit(submitted: FormEvent<HTMLFormElement>) {
        submitted.preventDefault()
        save.mutate()
    }

    return (
        <form
            className="space-y-4 rounded-md border border-border p-4"
            onSubmit={handleSubmit}
        >
            <h3 className="font-medium">{title}</h3>
            <div className="grid gap-4 sm:grid-cols-3">
                <Field id="npc-mode" label="Cách hiện">
                    <Select
                        value={form.mode}
                        onValueChange={mode =>
                            change({ mode: mode as NpcMode })
                        }
                    >
                        <SelectTrigger id="npc-mode">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(MODE_NAMES).map(([mode, name]) => (
                                <SelectItem key={mode} value={mode}>
                                    {name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>
                {form.mode === "event" ? (
                    <>
                        <Field id="npc-event" label="Sự kiện">
                            <Select
                                value={form.event_code ?? ""}
                                onValueChange={event_code =>
                                    change({ event_code })
                                }
                            >
                                <SelectTrigger id="npc-event">
                                    <SelectValue placeholder="Chọn sự kiện" />
                                </SelectTrigger>
                                <SelectContent>
                                    {events.map(one => (
                                        <SelectItem
                                            key={one.code}
                                            value={one.code}
                                        >
                                            {one.name}
                                            {one.is_built ? "" : " (chưa làm)"}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Field>
                        <NumberField
                            id="npc-lead"
                            label="Hiện trước giờ mở (phút)"
                            value={form.lead_minutes}
                            onChange={lead_minutes => change({ lead_minutes })}
                        />
                        <NumberField
                            id="npc-stay"
                            label="Ở lại sau khi hết (phút, 1439 là đến nửa đêm)"
                            value={form.stay_minutes}
                            onChange={stay_minutes => change({ stay_minutes })}
                        />
                    </>
                ) : null}
                {form.mode === "hours" ? (
                    <>
                        <Field id="npc-open" label="Giờ hiện">
                            <Input
                                id="npc-open"
                                value={openText}
                                onChange={typed =>
                                    setOpenText(typed.target.value)
                                }
                            />
                        </Field>
                        <NumberField
                            id="npc-length"
                            label="Đứng trong (phút)"
                            value={form.length_minutes}
                            onChange={length_minutes =>
                                change({ length_minutes })
                            }
                        />
                    </>
                ) : null}
                {form.mode === "dates" ? (
                    <>
                        <Field id="npc-from" label="Từ ngày">
                            <Input
                                id="npc-from"
                                type="date"
                                value={form.from_date ?? ""}
                                onChange={typed =>
                                    change({
                                        from_date: typed.target.value || null,
                                    })
                                }
                            />
                        </Field>
                        <Field id="npc-until" label="Đến hết ngày">
                            <Input
                                id="npc-until"
                                type="date"
                                value={form.until_date ?? ""}
                                onChange={typed =>
                                    change({
                                        until_date: typed.target.value || null,
                                    })
                                }
                            />
                        </Field>
                    </>
                ) : null}
            </div>
            {form.mode === "week" ? (
                <WeekSlots slots={slots} onChange={setSlots} />
            ) : null}
            {row ? (
                <SpotPicker row={row} spots={spots} onChange={setSpots} />
            ) : (
                <p className="text-sm text-muted-foreground">
                    Vị trí đã chọn riêng cho từng NPC được giữ nguyên. Muốn đổi
                    vị trí thì bấm Sửa ở từng NPC.
                </p>
            )}
            <CheckField
                label="Mỗi lần hiện đứng ở một chỗ ngẫu nhiên trên bản đồ"
                checked={form.is_random}
                onChange={is_random => change({ is_random })}
            />
            {form.mode === "event" && event && !event.is_built ? (
                <p className="text-sm text-muted-foreground">
                    Sự kiện này chưa làm xong nên NPC sẽ không hiện.
                </p>
            ) : null}
            {"problem" in checked ? (
                <p className="text-sm text-muted-foreground">
                    {checked.problem}
                </p>
            ) : null}
            <Problem error={save.error} />
            <div className="flex gap-2">
                <Button
                    type="submit"
                    disabled={"problem" in checked || save.isPending}
                >
                    Lưu
                </Button>
                <Button type="button" variant="outline" onClick={onDone}>
                    Đóng
                </Button>
            </div>
        </form>
    )
}
