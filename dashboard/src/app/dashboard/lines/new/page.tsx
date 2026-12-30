import { LineForm } from "@/components/lines/line-form"

export default function NewLinePage() {
    return (
        <div className="space-y-6 p-6">
            <div>
                <h1 className="text-2xl font-bold">Thêm kênh chơi</h1>
                <p className="text-sm text-muted-foreground">
                    Kênh mới có hiệu lực ngay sau khi lưu.
                </p>
            </div>
            <LineForm mode="create" />
        </div>
    )
}
