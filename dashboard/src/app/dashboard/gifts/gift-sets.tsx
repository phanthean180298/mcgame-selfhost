"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    formatNumber,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    canSend,
    CONFIDENCE_LABELS,
    GIFT_SET_GROUPS,
    type GiftSet,
    type GiftSetReward,
    missingFrom,
} from "@/lib/gift-sets"
import { GIFT_SETS } from "@/lib/gift-sets-data"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["gift-sets"]
const LINK = "underline underline-offset-4"

type SetStates = {
    on: { key: string; switched_by: string }[]
    bagRows: Record<string, number>
}

function rewardText(reward: GiftSetReward): string {
    const count = reward.count ? ` x${formatNumber(reward.count)}` : ""
    const rate = reward.rate === undefined ? "" : ` (${reward.rate}%)`
    return `${reward.name}${count}${rate}`
}

export function GiftSets() {
    const queryClient = useQueryClient()
    const [group, setGroup] = useState("")
    const [isOnlyOn, setIsOnlyOn] = useState(false)
    const states = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () => fetchAPI<SetStates>(DASHBOARD_API_ENDPOINTS.giftSets),
    })
    const change = useMutation({
        mutationFn: (body: { key: string; isOn: boolean }) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.giftSets, {
                method: "PUT",
                body: JSON.stringify(body),
            }),
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })
    const on = new Set(states.data?.on.map(one => one.key))
    const shown = GIFT_SETS.filter(
        set => (!group || set.group === group) && (!isOnlyOn || on.has(set.key))
    )

    return (
        <div className="space-y-5">
            <p className="max-w-prose text-muted-foreground">
                {GIFT_SETS.length} bộ quà chép từ trang của game gốc, lúc đầu
                đều tắt. Bật một bộ thì chọn được bộ đó khi gửi quà. Bật không
                tự phát gì cho người chơi và không đổi quà đang có trong game.
            </p>
            <div className="flex flex-wrap items-end gap-4">
                <div className="w-56">
                    <Field id="gift-set-group" label="Nhóm">
                        <select
                            id="gift-set-group"
                            className={SELECT_CLASS}
                            value={group}
                            onChange={event => setGroup(event.target.value)}
                        >
                            <option value="">Tất cả</option>
                            {Object.entries(GIFT_SET_GROUPS).map(
                                ([key, label]) => (
                                    <option key={key} value={key}>
                                        {label}
                                    </option>
                                )
                            )}
                        </select>
                    </Field>
                </div>
                <CheckField
                    label="Chỉ bộ đang bật"
                    checked={isOnlyOn}
                    onChange={setIsOnlyOn}
                />
            </div>
            <Problem error={states.error ?? change.error} />
            {shown.length === 0 ? <p>Không có bộ nào.</p> : null}
            <ul className="divide-y border-y">
                {shown.map(set => (
                    <SetEntry
                        key={set.key}
                        set={set}
                        isOn={on.has(set.key)}
                        isBusy={!states.data || change.isPending}
                        bagRows={
                            set.bag
                                ? (states.data?.bagRows[set.bag] ?? 0)
                                : null
                        }
                        onSwitch={isOn => change.mutate({ key: set.key, isOn })}
                    />
                ))}
            </ul>
        </div>
    )
}

function SetEntry({
    set,
    isOn,
    isBusy,
    bagRows,
    onSwitch,
}: {
    set: GiftSet
    isOn: boolean
    isBusy: boolean
    bagRows: number | null
    onSwitch: (isOn: boolean) => void
}) {
    const missing = missingFrom(set)
    const isSendable = set.rewards.some(canSend)

    return (
        <li className="space-y-1.5 py-4">
            <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-semibold">{set.title}</h3>
                {set.paid ? (
                    <Badge variant="outline">Bản gốc phát theo nạp hoặc tiêu</Badge>
                ) : null}
                <div className="ml-auto flex items-center gap-2 text-sm">
                    <span id={`set-${set.key}`}>
                        {isSendable
                            ? isOn
                                ? "Đang bật"
                                : "Đang tắt"
                            : "Chỉ để tham khảo"}
                    </span>
                    {isSendable ? (
                        <Switch
                            checked={isOn}
                            disabled={isBusy}
                            aria-label={`Bật bộ ${set.title}`}
                            onCheckedChange={onSwitch}
                        />
                    ) : null}
                </div>
            </div>
            <p className="max-w-prose">
                {set.rewards.map(rewardText).join(", ")}
            </p>
            {missing.length > 0 ? (
                <p className="max-w-prose text-sm">
                    Dữ liệu game chưa có hoặc chưa rõ món nào:{" "}
                    {missing.map(reward => reward.name).join(", ")}. Các món này
                    không gửi được.
                </p>
            ) : null}
            {set.bag && bagRows !== null ? (
                <p className="text-sm">
                    Trong game hiện nay:{" "}
                    {bagRows > 0
                        ? `túi này có ${bagRows} dòng.`
                        : "túi này chưa có ruột, mở không ra gì."}{" "}
                    <Link
                        className={LINK}
                        href={`/dashboard/box-items/${set.bag}`}
                    >
                        Mở trang túi để điền ruột theo nguồn
                    </Link>
                </p>
            ) : null}
            <p className="max-w-prose text-sm text-muted-foreground">
                {set.note} {CONFIDENCE_LABELS[set.confidence]}
                {set.date ? `, bài ngày ${set.date}` : ""}.{" "}
                <a
                    className={LINK}
                    href={set.source}
                    target="_blank"
                    rel="noreferrer"
                >
                    Trang nguồn
                </a>
            </p>
        </li>
    )
}
