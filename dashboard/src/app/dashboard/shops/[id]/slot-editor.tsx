"use client"

import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    formatNumber,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { DataChange } from "@/lib/bag-contents"
import {
    BOX_ITEM_GAME_CURRENCY_OPTIONS,
    boxItemGameCurrencyName,
} from "@/lib/box-item-awards"
import {
    discounted,
    HIDDEN_MARK,
    MARK_LABELS,
    type Price,
    PRICE_KIND_LABELS,
    type PriceKind,
    priceOf,
    priceProblem,
    priceText,
    priceWarnings,
    type ShopGood,
    slotChanges,
    type SlotState,
    VIP_SHOP,
    withPrice,
} from "@/lib/shop-slots"
import { fetchAPI } from "@/services/api"

const KINDS = Object.keys(PRICE_KIND_LABELS) as PriceKind[]
const NO_LABEL = 0

function CurrencySelect({
    id,
    value,
    none,
    onChange,
}: {
    id: string
    value: number
    none: string
    onChange: (value: number) => void
}) {
    return (
        <select
            id={id}
            className={SELECT_CLASS}
            value={value}
            onChange={event => onChange(Number(event.target.value))}
        >
            <option value={0}>{none}</option>
            {BOX_ITEM_GAME_CURRENCY_OPTIONS.map(option => (
                <option key={option.value} value={Number(option.value)}>
                    {option.label}
                </option>
            ))}
        </select>
    )
}

export function SlotEditor({
    good,
    name,
    shop,
    onSaved,
    onClose,
}: {
    good: ShopGood
    name: string
    shop: number
    onSaved: () => void
    onClose: () => void
}) {
    const [price, setPrice] = useState<Price>(() => priceOf(good.state))
    const [isPriceTouched, setIsPriceTouched] = useState(false)
    const [rest, setRest] = useState(good.state)
    const [percent, setPercent] = useState(0)
    const [reason, setReason] = useState("")
    const history = useQuery({
        queryKey: ["slot", good.id, good.version],
        queryFn: () =>
            fetchAPI<{ changes: DataChange[]; version: number; origin: number }>(
                DASHBOARD_API_ENDPOINTS.shopSlot(good.id)
            ),
    })
    const next = isPriceTouched ? withPrice(rest, price) : rest
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.shopSlot(good.id), {
                method: "PUT",
                body: JSON.stringify({
                    state: next,
                    version: good.version,
                    reason,
                }),
            }),
        onSuccess: onSaved,
    })

    const textOf = (state: SlotState) =>
        priceText(good, state, boxItemGameCurrencyName)
    const put = (patch: Partial<Price>) => {
        setPrice({ ...price, ...patch })
        setIsPriceTouched(true)
    }
    const problem = isPriceTouched ? priceProblem(good, shop, price) : null
    const isDirty = JSON.stringify(next) !== JSON.stringify(good.state)
    const kinds = shop === VIP_SHOP ? (["gold"] as const) : KINDS
    const isHidden = rest.st === HIDDEN_MARK

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader>
                    <CardTitle>
                        {name}{" "}
                        <span className="font-normal text-muted-foreground tabular-nums">
                            {good.item_id}
                        </span>
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Field id="price-kind" label="Bán bằng">
                            <select
                                id="price-kind"
                                className={SELECT_CLASS}
                                value={price.kind}
                                onChange={event =>
                                    put({
                                        kind: event.target.value as PriceKind,
                                    })
                                }
                            >
                                {kinds.map(kind => (
                                    <option key={kind} value={kind}>
                                        {PRICE_KIND_LABELS[kind]}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        {price.kind === "points" ? (
                            <Field id="price-currency" label="Loại điểm">
                                <CurrencySelect
                                    id="price-currency"
                                    value={price.currency}
                                    none="Chọn loại điểm"
                                    onChange={currency => put({ currency })}
                                />
                            </Field>
                        ) : null}
                        {price.kind === "own" ? null : (
                            <NumberField
                                id="price-amount"
                                label="Giá một món"
                                value={price.amount}
                                onChange={amount => put({ amount })}
                            />
                        )}
                        {price.kind === "points" ? (
                            <Field id="price-second" label="Thu thêm loại điểm">
                                <CurrencySelect
                                    id="price-second"
                                    value={price.secondCurrency}
                                    none="Không thu thêm"
                                    onChange={secondCurrency =>
                                        put({ secondCurrency })
                                    }
                                />
                            </Field>
                        ) : null}
                        {price.kind === "points" && price.secondCurrency > 0 ? (
                            <NumberField
                                id="price-second-amount"
                                label="Số điểm thu thêm"
                                value={price.secondAmount}
                                onChange={secondAmount => put({ secondAmount })}
                            />
                        ) : null}
                    </div>

                    {price.kind === "own" ? null : (
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="w-32">
                                <NumberField
                                    id="price-percent"
                                    label="Giảm (%)"
                                    value={percent}
                                    onChange={value =>
                                        setPercent(Math.min(99, value))
                                    }
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={percent === 0}
                                onClick={() => {
                                    put({
                                        amount: discounted(
                                            price.amount,
                                            percent
                                        ),
                                    })
                                    setPercent(0)
                                }}
                            >
                                Tính giá đã giảm
                            </Button>
                            <p className="max-w-prose text-sm text-muted-foreground">
                                Game không có cột giá cũ, nên giảm giá là lưu
                                hẳn giá thấp hơn. Hết đợt thì bấm hoàn lại ở
                                lịch sử.
                            </p>
                        </div>
                    )}

                    <div className="flex flex-wrap items-end gap-5">
                        <div className="w-52">
                            <Field id="slot-mark" label="Nhãn">
                                <select
                                    id="slot-mark"
                                    className={SELECT_CLASS}
                                    value={Math.max(NO_LABEL, rest.st)}
                                    onChange={event =>
                                        setRest({
                                            ...rest,
                                            st: Number(event.target.value),
                                        })
                                    }
                                >
                                    {Object.entries(MARK_LABELS).map(
                                        ([mark, label]) => (
                                            <option key={mark} value={mark}>
                                                {label}
                                            </option>
                                        )
                                    )}
                                </select>
                            </Field>
                        </div>
                        {price.kind === "points" || shop === VIP_SHOP ? null : (
                            <CheckField
                                label="Chỉ nhận tiền không khóa"
                                checked={rest.gt === 1}
                                onChange={value =>
                                    setRest({ ...rest, gt: value ? 1 : 0 })
                                }
                            />
                        )}
                        <CheckField
                            label="Ngừng bán"
                            checked={rest.closed}
                            onChange={closed => setRest({ ...rest, closed })}
                        />
                    </div>
                    {isHidden && !rest.closed ? (
                        <p className="max-w-prose text-sm text-muted-foreground">
                            Ẩn chỉ giấu món khỏi danh sách. Một số cửa sổ khác
                            vẫn mua món này theo giá ở đây, nên muốn chặn hẳn
                            thì chọn thêm Ngừng bán.
                        </p>
                    ) : null}
                    {rest.closed ? (
                        <p className="max-w-prose text-sm text-muted-foreground">
                            Máy chủ từ chối mua ngay sau khi lưu. Món vẫn còn
                            trong danh sách của game tới lần đóng gói client kế
                            tiếp.
                        </p>
                    ) : null}

                    {isDirty ? (
                        <ul className="space-y-1 text-sm">
                            {slotChanges(good.state, next, textOf).map(line => (
                                <li key={line}>{line}</li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Đang bán với giá {textOf(good.state)}.
                            {good.resell
                                ? ` Cửa hàng thu lại tối đa ${formatNumber(good.resell)} bạc.`
                                : ""}
                        </p>
                    )}
                    {priceWarnings(good, next).map(text => (
                        <p
                            key={text}
                            role="alert"
                            className="max-w-prose text-sm text-destructive"
                        >
                            {text}
                        </p>
                    ))}

                    <Field id="slot-reason" label="Lý do sửa">
                        <Input
                            id="slot-reason"
                            maxLength={300}
                            value={reason}
                            onChange={event => setReason(event.target.value)}
                        />
                    </Field>
                    <Problem error={save.error} />
                    {problem ? (
                        <p role="alert" className="text-sm text-destructive">
                            {problem}
                        </p>
                    ) : null}
                    <div className="flex gap-3">
                        <Button
                            type="button"
                            disabled={
                                !isDirty || problem !== null || save.isPending
                            }
                            onClick={() => save.mutate()}
                        >
                            Lưu
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Đóng
                        </Button>
                    </div>
                </CardContent>
            </Card>
            <Problem error={history.error} />
            {history.data ? (
                <ChangeHistory
                    changes={history.data.changes}
                    version={history.data.version}
                    origin={history.data.origin}
                    describe={change =>
                        slotChanges(
                            change.before as SlotState,
                            change.after as SlotState,
                            textOf
                        ).map(line => <p key={line}>{line}</p>)
                    }
                    onDone={onSaved}
                />
            ) : null}
        </div>
    )
}
