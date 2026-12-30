"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { usePlayerAction } from "@/hooks/use-player-detail"

export type AccountBan = { banned: boolean; reason?: string; until?: string }

const BAN_LENGTHS = [
    { hours: 24, label: "1 ngày" },
    { hours: 24 * 7, label: "7 ngày" },
    { hours: 24 * 30, label: "30 ngày" },
    { hours: 0, label: "Vĩnh viễn" },
]

/** Bans or unbans the whole account, not only this character. */
export function BanCard({
    ban,
    playerId,
}: {
    ban?: AccountBan
    playerId: number
}) {
    const action = usePlayerAction(playerId)
    const [hours, setHours] = useState(String(BAN_LENGTHS[0].hours))

    if (!ban) return null
    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-base">Quyền vào game</CardTitle>
            </CardHeader>
            <CardContent>
                {ban.banned ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-destructive">
                            Đang khóa{" "}
                            {ban.until
                                ? `until ${new Date(ban.until).toLocaleString("vi-VN")}`
                                : "permanently"}
                            . Lý do: {ban.reason}
                        </p>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={action.isPending}
                            onClick={() =>
                                action.mutate({ action: "unban_account" })
                            }
                        >
                            Mở khóa
                        </Button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="space-y-1">
                            <Label htmlFor="ban-length" className="text-xs">
                                Khóa trong
                            </Label>
                            <Select value={hours} onValueChange={setHours}>
                                <SelectTrigger id="ban-length" className="w-40">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {BAN_LENGTHS.map(length => (
                                        <SelectItem
                                            key={length.hours}
                                            value={String(length.hours)}
                                        >
                                            {length.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <Button
                            size="sm"
                            variant="destructive"
                            disabled={action.isPending}
                            onClick={() =>
                                action.mutate({
                                    action: "ban_account",
                                    payload: { hours: Number(hours) },
                                })
                            }
                        >
                            Khóa tài khoản
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
