"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    ItemTypeField,
    NumberField,
    Problem,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { confirmWithReason } from "@/lib/admin/reason-prompt"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    CATEGORIES,
    MAX_TIERS,
    type RankingSnapshot,
    type Tier,
    tiersProblem,
} from "@/lib/rankings"
import { fetchAPI } from "@/services/api"

function emptyTier(place: number): Tier {
    return {
        first: place,
        last: place,
        money: 0,
        gold: 0,
        item_id: 0,
        item_type: 1,
        count: 1,
        bound: true,
    }
}

function TierFields({
    at,
    tier,
    onChange,
    onRemove,
}: {
    at: number
    tier: Tier
    onChange: (patch: Partial<Tier>) => void
    onRemove: () => void
}) {
    const numbers = [
        ["first", "Từ hạng"],
        ["last", "Đến hạng"],
        ["money", "Bạc"],
        ["gold", "Vàng"],
        ["item_id", "Mã vật phẩm, để trống nếu không có"],
        ["count", "Số lượng"],
    ] as const
    return (
        <fieldset className="grid gap-3 rounded-md border p-3 sm:grid-cols-4">
            <legend className="px-1 text-sm font-medium">{`Mức ${at + 1}`}</legend>
            {numbers.map(([field, label]) => (
                <NumberField
                    key={field}
                    id={`tier-${at}-${field}`}
                    label={label}
                    value={tier[field]}
                    onChange={value => onChange({ [field]: value })}
                />
            ))}
            <ItemTypeField
                id={`tier-${at}-type`}
                value={tier.item_type}
                onChange={item_type => onChange({ item_type })}
            />
            <div className="flex items-end justify-between gap-3">
                <CheckField
                    label="Khóa"
                    checked={tier.bound}
                    onChange={bound => onChange({ bound })}
                />
                <Button type="button" variant="outline" onClick={onRemove}>
                    Bỏ mức
                </Button>
            </div>
        </fieldset>
    )
}

export function RewardForm({
    snapshot,
    queryKey,
    onDone,
}: {
    snapshot: RankingSnapshot
    queryKey: string[]
    onDone: () => void
}) {
    const queryClient = useQueryClient()
    const [subject, setSubject] = useState(
        `Quà xếp hạng ${CATEGORIES[snapshot.category]}`
    )
    const [body, setBody] = useState("")
    const [tiers, setTiers] = useState<Tier[]>([emptyTier(1)])
    const problem = tiersProblem(tiers)
    const reward = useMutation({
        mutationFn: async () => {
            const reason = await confirmWithReason("reward_ranking")
            return fetchAPI(
                DASHBOARD_API_ENDPOINTS.rankingSnapshot(snapshot.id),
                {
                    method: "POST",
                    body: JSON.stringify({ subject, body, tiers, reason }),
                }
            )
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey })
            onDone()
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        reward.mutate()
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <p className="text-sm text-muted-foreground">
                Quà gửi qua thư, mỗi kết quả chỉ trao được một lần. Nhân vật
                đang bị ẩn hoặc bị khóa không nhận quà.
            </p>
            <Field id="reward-subject" label="Tiêu đề thư">
                <Input
                    id="reward-subject"
                    required
                    maxLength={50}
                    value={subject}
                    onChange={event => setSubject(event.target.value)}
                />
            </Field>
            <Field id="reward-body" label="Nội dung thư">
                <Textarea
                    id="reward-body"
                    required
                    maxLength={450}
                    value={body}
                    onChange={event => setBody(event.target.value)}
                />
            </Field>
            {tiers.map((tier, at) => (
                <TierFields
                    key={at}
                    at={at}
                    tier={tier}
                    onChange={patch =>
                        setTiers(
                            tiers.map((old, index) =>
                                index === at ? { ...old, ...patch } : old
                            )
                        )
                    }
                    onRemove={() =>
                        setTiers(tiers.filter((_, index) => index !== at))
                    }
                />
            ))}
            <Button
                type="button"
                variant="outline"
                disabled={tiers.length >= MAX_TIERS}
                onClick={() =>
                    setTiers([
                        ...tiers,
                        emptyTier((tiers.at(-1)?.last ?? 0) + 1),
                    ])
                }
            >
                Thêm mức
            </Button>
            {problem ? (
                <p className="text-sm text-muted-foreground">{problem}</p>
            ) : null}
            <Problem error={reward.error} />
            <Button
                type="submit"
                disabled={reward.isPending || problem !== null}
            >
                Trao thưởng
            </Button>
        </form>
    )
}
