"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { usePlayerAction } from "@/hooks/use-player-detail"

export type ChatMute = { muted: boolean; reason?: string; until?: string }

const MUTE_LENGTHS = [
    { hours: 1, label: "1 giờ" },
    { hours: 24, label: "1 ngày" },
    { hours: 24 * 7, label: "7 ngày" },
]

/** Stops the whole account from chatting and sending mail for a time. */
export function MuteCard({
    mute,
    playerId,
}: {
    mute?: ChatMute
    playerId: number
}) {
    const action = usePlayerAction(playerId)

    if (!mute) return null
    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base">Quyền chat</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
                {mute.muted ? (
                    <>
                        <p className="text-destructive">
                            Cấm chat đến{" "}
                            {new Date(mute.until ?? "").toLocaleString("vi-VN")}
                            . Lý do: {mute.reason}
                        </p>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={action.isPending}
                            onClick={() =>
                                action.mutate({ action: "unmute_chat" })
                            }
                        >
                            Bỏ cấm chat
                        </Button>
                    </>
                ) : (
                    MUTE_LENGTHS.map(length => (
                        <Button
                            key={length.hours}
                            size="sm"
                            variant="outline"
                            disabled={action.isPending}
                            onClick={() =>
                                action.mutate({
                                    action: "mute_chat",
                                    payload: { hours: length.hours },
                                })
                            }
                        >
                            Cấm chat {length.label}
                        </Button>
                    ))
                )}
            </CardContent>
        </Card>
    )
}
