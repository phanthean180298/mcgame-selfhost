"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    NumberField,
    Problem,
} from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { type ItemUsage, UsageList } from "@/components/game-data/usage-list"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    changedFields,
    type DataChange,
    ITEM_FIELD_LABELS,
    type ItemFields,
} from "@/lib/bag-contents"
import { fetchAPI } from "@/services/api"

const ITEM_TABLE = 29
const FIELD_KEYS = Object.keys(ITEM_FIELD_LABELS) as (keyof ItemFields)[]

function describe(change: DataChange) {
    const before = change.before as Record<string, unknown>
    const after = change.after as Record<string, unknown>
    return FIELD_KEYS.filter(key => before[key] !== after[key]).map(key => (
        <p key={key}>
            {ITEM_FIELD_LABELS[key]}: {String(before[key] ?? "trống")} đổi thành{" "}
            {String(after[key] ?? "trống")}
        </p>
    ))
}

export function ItemEditor({
    itemId,
    tableId,
    template,
    usage,
    changes,
    version,
    origin,
    onSaved,
}: {
    itemId: number
    tableId: number
    template: Record<string, unknown>
    usage: ItemUsage
    changes: DataChange[]
    version: number
    origin: number
    onSaved: () => void
}) {
    const isItem = tableId === ITEM_TABLE
    const start = Object.fromEntries(
        FIELD_KEYS.filter(
            key => isItem || (key !== "info" && key !== "stack_max")
        ).map(key => [key, template[key] ?? null])
    ) as unknown as ItemFields
    const [fields, setFields] = useState(start)
    const [reason, setReason] = useState("")
    const put = (patch: Partial<ItemFields>) =>
        setFields({ ...fields, ...patch })
    const changed = changedFields({ ...start }, { ...fields })
    const isDirty = Object.keys(changed).length > 0

    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.itemDetail(itemId), {
                method: "PUT",
                body: JSON.stringify({
                    tableId,
                    fields: changed,
                    version,
                    reason,
                }),
            }),
        onSuccess: onSaved,
    })

    return (
        <section className="space-y-4" aria-label="Sửa vật phẩm">
            <UsageList usage={usage} />
            {usage.rows > 0 || usage.rule ? (
                <Link
                    className="text-sm underline underline-offset-4"
                    href={`/dashboard/box-items/${itemId}`}
                >
                    Xem ruột túi này
                </Link>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                    <Field id="item-name" label={ITEM_FIELD_LABELS.name}>
                        <Input
                            id="item-name"
                            maxLength={120}
                            value={fields.name ?? ""}
                            onChange={event => put({ name: event.target.value })}
                        />
                    </Field>
                </div>
                <div className="sm:col-span-2">
                    <Field
                        id="item-description"
                        label={ITEM_FIELD_LABELS.description}
                    >
                        <Textarea
                            id="item-description"
                            maxLength={2000}
                            value={fields.description ?? ""}
                            onChange={event =>
                                put({ description: event.target.value || null })
                            }
                        />
                    </Field>
                </div>
                {isItem ? (
                    <div className="sm:col-span-2">
                        <Field id="item-info" label={ITEM_FIELD_LABELS.info}>
                            <Input
                                id="item-info"
                                value={fields.info ?? ""}
                                onChange={event =>
                                    put({ info: event.target.value || null })
                                }
                            />
                        </Field>
                    </div>
                ) : null}
                <NumberField
                    id="item-price"
                    label={ITEM_FIELD_LABELS.price}
                    value={fields.price}
                    onChange={price => put({ price })}
                />
                <NumberField
                    id="item-level"
                    label={ITEM_FIELD_LABELS.req_level}
                    value={fields.req_level}
                    onChange={req_level => put({ req_level })}
                />
                {isItem ? (
                    <NumberField
                        id="item-stack"
                        label={ITEM_FIELD_LABELS.stack_max}
                        value={fields.stack_max ?? 1}
                        onChange={stack_max => put({ stack_max })}
                    />
                ) : null}
                <div className="flex flex-wrap gap-4 self-end">
                    <CheckField
                        label="Khóa khi thu thập hoặc admin gửi"
                        checked={fields.bind_type !== 0}
                        onChange={value => put({ bind_type: value ? 1 : 0 })}
                    />
                    <CheckField
                        label={ITEM_FIELD_LABELS.tradable}
                        checked={fields.tradable === 1}
                        onChange={value => put({ tradable: value ? 1 : 0 })}
                    />
                </div>
                <div className="sm:col-span-2">
                    <Field id="item-reason" label="Lý do sửa">
                        <Input
                            id="item-reason"
                            maxLength={300}
                            value={reason}
                            onChange={event => setReason(event.target.value)}
                        />
                    </Field>
                </div>
            </div>
            <Problem error={save.error} />
            <Button
                type="button"
                disabled={!isDirty || save.isPending}
                onClick={() => save.mutate()}
            >
                Lưu vật phẩm
            </Button>
            <p className="max-w-prose text-sm text-muted-foreground">
                Cửa hàng mua lại theo giá gốc sau khi giảm, và không bao giờ cao
                hơn giá đang bán rẻ nhất. Các số có hiệu lực trong game ngay sau
                khi lưu. Tên và mô tả mà người chơi thấy nằm trong
                tệp của client, nên chỉ đổi sau lần đóng gói client tiếp theo.
            </p>
            <ChangeHistory
                changes={changes}
                version={version}
                origin={origin}
                describe={describe}
                onDone={onSaved}
            />
        </section>
    )
}
