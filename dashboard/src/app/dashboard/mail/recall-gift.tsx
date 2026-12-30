"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"

import { formatNumber, Problem } from "@/components/donate/form-parts"
import { type Thing, ThingSearch } from "@/components/game-data/thing-search"
import { Button } from "@/components/ui/button"
import { confirmWithReason } from "@/lib/admin/reason-prompt"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { GiftSend } from "@/lib/gift-sends"
import { fetchAPI } from "@/services/api"

/** Takes a gift back from chosen characters or from everyone. What was already opened stays with the player. */
export function RecallGift({
    send,
    onDone,
    onClose,
}: {
    send: GiftSend
    onDone: () => void
    onClose: () => void
}) {
    const [people, setPeople] = useState<Thing[]>([])
    const recall = useMutation({
        mutationFn: async (recipients: number[] | null) => {
            const reason = await confirmWithReason("recall_mail")
            return fetchAPI<{ taken: number; claimed: number }>(
                DASHBOARD_API_ENDPOINTS.mailRecall,
                {
                    method: "POST",
                    body: JSON.stringify({
                        batch: send.batch,
                        recipients,
                        reason,
                    }),
                }
            )
        },
        onSuccess: () => {
            setPeople([])
            onDone()
        },
    })

    return (
        <section className="space-y-3 border-y py-4">
            <h3 className="font-semibold">Thu hồi: {send.subject}</h3>
            <p className="max-w-prose text-sm">
                Chỉ lấy lại được thư chưa nhận. Quà người chơi đã lấy ra khỏi
                thư thì giữ nguyên.
                {send.is_finished
                    ? ""
                    : " Quà còn đang gửi: thu hồi của tất cả sẽ dừng gửi luôn, còn của từng người thì đợi gửi xong."}
            </p>
            <ThingSearch
                label="Chọn từng người để thu hồi"
                path={DASHBOARD_API_ENDPOINTS.mailRecipients}
                onPick={found =>
                    setPeople([
                        ...people.filter(one => one.id !== found.id),
                        found,
                    ])
                }
            />
            {people.length > 0 ? (
                <p>Đã chọn: {people.map(one => one.name).join(", ")}</p>
            ) : null}
            <div className="flex flex-wrap gap-3">
                <Button
                    type="button"
                    disabled={
                        people.length === 0 ||
                        recall.isPending ||
                        !send.is_finished
                    }
                    onClick={() => recall.mutate(people.map(one => one.id))}
                >
                    Thu hồi của {people.length || "người"} đã chọn
                </Button>
                <Button
                    type="button"
                    variant="destructive"
                    disabled={recall.isPending}
                    onClick={() => recall.mutate(null)}
                >
                    Thu hồi của tất cả
                </Button>
                <Button type="button" variant="outline" onClick={onClose}>
                    Đóng
                </Button>
            </div>
            <Problem error={recall.error} />
            {recall.isSuccess ? (
                <p role="status">
                    Đã lấy lại {formatNumber(recall.data.taken)} thư.{" "}
                    {formatNumber(recall.data.claimed)} thư đã nhận trước đó.
                </p>
            ) : null}
        </section>
    )
}
