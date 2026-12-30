"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import type { GemOption } from "@/services/item.service"

import { getGemOptionLabel } from "../_lib/shared"

type GemsCardProps = {
    socketCount: number
    gems: string[]
    gemOptions: GemOption[]
    gemOptionsById: Map<number, GemOption>
    gemOptionsLoading: boolean
    sending: boolean
    onUpdateGemValue: (index: number, value: string) => void
}

export function GemsCard({
    socketCount,
    gems,
    gemOptions,
    gemOptionsById,
    gemOptionsLoading,
    sending,
    onUpdateGemValue,
}: GemsCardProps) {
    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle>Bảo thạch đã khảm</CardTitle>
            </CardHeader>
            <CardContent>
                {socketCount > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {gems.map((gemValue, index) => (
                            <div
                                key={`gem-${index}`}
                                className="flex flex-col gap-2"
                            >
                                <Label htmlFor={`send-gem-${index}`}>
                                    Lỗ {index + 1}
                                </Label>
                                <Select
                                    value={gemValue || "__none__"}
                                    onValueChange={value =>
                                        onUpdateGemValue(
                                            index,
                                            value === "__none__" ? "" : value
                                        )
                                    }
                                    disabled={sending || gemOptionsLoading}
                                >
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <SelectTrigger
                                                id={`send-gem-${index}`}
                                                className="w-full min-w-0"
                                            >
                                                <SelectValue
                                                    placeholder={
                                                        gemOptionsLoading
                                                            ? "Đang tải bảo thạch…"
                                                            : "Chọn bảo thạch"
                                                    }
                                                />
                                            </SelectTrigger>
                                        </TooltipTrigger>
                                        <TooltipContent className="max-w-md">
                                            {gemValue
                                                ? (() => {
                                                      const selectedGem =
                                                          gemOptionsById.get(
                                                              Number.parseInt(
                                                                  gemValue,
                                                                  10
                                                              )
                                                          )
                                                      return selectedGem
                                                          ? getGemOptionLabel(
                                                                selectedGem
                                                            )
                                                          : `Bảo thạch ${gemValue}`
                                                  })()
                                                : gemOptionsLoading
                                                  ? "Đang tải bảo thạch…"
                                                  : "Chọn bảo thạch"}
                                        </TooltipContent>
                                    </Tooltip>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="__none__">
                                                Không khảm
                                            </SelectItem>
                                            {gemOptions.map(gem => (
                                                <SelectItem
                                                    key={gem.itemId}
                                                    value={String(gem.itemId)}
                                                >
                                                    {getGemOptionLabel(gem)}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">
                        Món này không có lỗ khảm.
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
