import { Button } from "@/components/ui/button"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    canRestoreAlone,
    CURRENCY_NAMES,
    describeItem,
    itemKey,
    moneyAfter,
    type SnapshotDifference,
    type SnapshotItem,
} from "@/lib/snapshot"

export type NamedDifference = SnapshotDifference & {
    names: Record<string, string>
}

type Props = {
    difference: NamedDifference
    busy: boolean
    onRestoreItem: (itemId: number) => void
    onRestoreAll: () => void
}

const format = (value: number) => value.toLocaleString("vi-VN")

function ItemRows({
    items,
    names,
    busy,
    onRestoreItem,
}: {
    items: SnapshotItem[]
    names: Record<string, string>
    busy: boolean
    onRestoreItem: (itemId: number) => void
}) {
    return items.map(item => (
        <TableRow key={item.id}>
            <TableCell>
                {names[itemKey(item.item_type, item.template_id)] ??
                    `Mã ${item.template_id}`}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {format(item.then)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
                {format(item.now)}
            </TableCell>
            <TableCell className="whitespace-normal">
                {describeItem(item)}
            </TableCell>
            <TableCell>
                {canRestoreAlone(item) ? (
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => onRestoreItem(item.id)}
                    >
                        Trả món này
                    </Button>
                ) : null}
            </TableCell>
        </TableRow>
    ))
}

function MoneyTable({ wallet }: { wallet: SnapshotDifference["wallet"] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Tiền</TableHead>
                    <TableHead className="text-right">Lúc lưu</TableHead>
                    <TableHead className="text-right">Hiện tại</TableHead>
                    <TableHead className="text-right">
                        Đã đưa cho người khác
                    </TableHead>
                    <TableHead className="text-right">
                        Sau khi khôi phục
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {wallet.map(row => (
                    <TableRow key={row.currency}>
                        <TableCell>
                            {CURRENCY_NAMES[row.currency] ?? row.currency}
                        </TableCell>
                        {[row.then, row.now, row.heldBack, moneyAfter(row)].map(
                            (value, at) => (
                                <TableCell
                                    key={at}
                                    className="text-right tabular-nums"
                                >
                                    {format(value)}
                                </TableCell>
                            )
                        )}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

export function SnapshotDifferenceView({
    difference,
    busy,
    onRestoreItem,
    onRestoreAll,
}: Props) {
    const { items, pets, level, wallet, names } = difference
    return (
        <div className="space-y-6">
            <p>
                Cấp lúc lưu: {level.then ?? "không rõ"}. Cấp hiện tại:{" "}
                {level.now ?? "không rõ"}.
            </p>
            <MoneyTable wallet={wallet} />
            {items.length === 0 ? (
                <p className="text-muted-foreground">
                    Vật phẩm không khác bản lưu.
                </p>
            ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Vật phẩm</TableHead>
                            <TableHead className="text-right">
                                Lúc lưu
                            </TableHead>
                            <TableHead className="text-right">
                                Hiện tại
                            </TableHead>
                            <TableHead>Nếu khôi phục cả nhân vật</TableHead>
                            <TableHead>
                                <span className="sr-only">Thao tác</span>
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <ItemRows
                            items={items}
                            names={names}
                            busy={busy}
                            onRestoreItem={onRestoreItem}
                        />
                    </TableBody>
                </Table>
            )}
            {pets.length > 0 ? (
                <section>
                    <h3 className="font-medium">Pet khác bản lưu</h3>
                    <ul className="list-disc pl-5 text-sm">
                        {pets.map(pet => (
                            <li key={pet.id}>
                                {pet.name}: lúc lưu{" "}
                                {pet.then ? `cấp ${pet.then}` : "chưa có"}, hiện
                                tại {pet.now ? `cấp ${pet.now}` : "không còn"}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}
            <section className="space-y-2 rounded-lg border border-destructive p-4">
                <h3 className="font-medium">Khôi phục cả nhân vật</h3>
                <p className="text-sm">
                    Mọi thứ người chơi có sau bản lưu sẽ mất, kể cả quà đã nhận
                    từ thư và gift code, vàng đã đổi từ coin và đồ đã mua bằng
                    donate. Người chơi phải thoát game trước. Bản
                    hiện tại được chụp lại trước, nên có thể quay về.
                </p>
                <p className="text-sm">
                    Không đổi: bạn bè, bang hội, hôn nhân, thư, bảng xếp hạng.
                </p>
                <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={onRestoreAll}
                >
                    Khôi phục cả nhân vật
                </Button>
            </section>
        </div>
    )
}
