"use client"

import { CheckField, Field } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DAY_NAMES } from "@/lib/events"
import { MAX_SLOTS, type SlotDraft, WEEK_DAYS } from "@/lib/npc-week"

export function WeekSlots({
    slots,
    onChange,
}: {
    slots: SlotDraft[]
    onChange: (slots: SlotDraft[]) => void
}) {
    const change = (at: number, patch: Partial<SlotDraft>) =>
        onChange(
            slots.map((slot, index) =>
                index === at ? { ...slot, ...patch } : slot
            )
        )
    return (
        <div className="space-y-3">
            {slots.map((slot, at) => (
                <fieldset
                    key={at}
                    className="space-y-2 rounded-md border border-border p-3"
                >
                    <legend className="px-1 text-sm font-medium">
                        Khung giờ {at + 1}
                    </legend>
                    <div className="flex flex-wrap gap-4">
                        {WEEK_DAYS.map(day => (
                            <CheckField
                                key={day}
                                label={DAY_NAMES[day]}
                                checked={slot.days.includes(day)}
                                onChange={isOn =>
                                    change(at, {
                                        days: isOn
                                            ? [...slot.days, day]
                                            : slot.days.filter(
                                                  one => one !== day
                                              ),
                                    })
                                }
                            />
                        ))}
                    </div>
                    <div className="flex flex-wrap items-end gap-4">
                        <Field id={`slot-from-${at}`} label="Từ giờ">
                            <Input
                                id={`slot-from-${at}`}
                                value={slot.from}
                                onChange={typed =>
                                    change(at, { from: typed.target.value })
                                }
                            />
                        </Field>
                        <Field id={`slot-until-${at}`} label="Đến giờ">
                            <Input
                                id={`slot-until-${at}`}
                                value={slot.until}
                                onChange={typed =>
                                    change(at, { until: typed.target.value })
                                }
                            />
                        </Field>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={slots.length === 1}
                            onClick={() =>
                                onChange(
                                    slots.filter((_, index) => index !== at)
                                )
                            }
                        >
                            Bỏ khung giờ {at + 1}
                        </Button>
                    </div>
                </fieldset>
            ))}
            <Button
                type="button"
                variant="outline"
                disabled={slots.length >= MAX_SLOTS}
                onClick={() =>
                    onChange([
                        ...slots,
                        { days: [], from: "19:00", until: "23:00" },
                    ])
                }
            >
                Thêm khung giờ
            </Button>
            <p className="text-sm text-muted-foreground">
                Giờ kết thúc nhỏ hơn giờ bắt đầu là kéo sang ngày hôm sau.
            </p>
        </div>
    )
}
