"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { PostForm } from "@/app/dashboard/site-posts/post-form"
import { formatTime, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    describePost,
    KIND_LABELS,
    type SitePost,
    type SitePostForm,
} from "@/lib/site-posts"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["site-posts"]

const EMPTY: SitePostForm = {
    id: null,
    kind: "news",
    slug: "",
    title: "",
    summary: "",
    body: "",
    image_url: "",
    link_url: "",
    sort_order: 0,
    status: "draft",
    publish_at: null,
}

function formOf(post: SitePost): SitePostForm {
    return {
        id: post.id,
        kind: post.kind,
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        body: post.body,
        image_url: post.image_url ?? "",
        link_url: post.link_url ?? "",
        sort_order: post.sort_order,
        status: post.status,
        publish_at: post.publish_at,
    }
}

export default function SitePostsPage() {
    const [form, setForm] = useState<SitePostForm | null>(null)
    const list = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () =>
            fetchAPI<{ rows: SitePost[] }>(DASHBOARD_API_ENDPOINTS.sitePosts),
    })
    const rows = list.data?.rows ?? []
    const now = new Date()

    return (
        <div className="space-y-5">
            <p className="max-w-prose text-sm text-muted-foreground">
                Trang chủ chưa làm giao diện. Bài để ở trạng thái Đăng và đã tới
                giờ thì ai cũng đọc được qua đường /site/posts của máy chủ game.
                Bài nháp và bài ẩn không ra ngoài. Sửa bài xong, bên ngoài thấy
                sau khoảng một phút.
            </p>
            {form ? (
                <Card>
                    <CardHeader>
                        <CardTitle>
                            {form.id ? "Sửa bài" : "Bài mới"}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <PostForm
                            key={form.id ?? "new"}
                            start={form}
                            queryKey={QUERY_KEY}
                            onDone={() => setForm(null)}
                        />
                    </CardContent>
                </Card>
            ) : (
                <Button onClick={() => setForm(EMPTY)}>Viết bài mới</Button>
            )}
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.data && rows.length === 0 ? (
                <p className="text-muted-foreground">Chưa có bài nào.</p>
            ) : null}
            {rows.length > 0 ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Bài</TableHead>
                            <TableHead>Loại</TableHead>
                            <TableHead>Trạng thái</TableHead>
                            <TableHead>Giờ đăng</TableHead>
                            <TableHead>Sửa cuối</TableHead>
                            <TableHead />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map(row => (
                            <TableRow key={row.id}>
                                <TableCell className="whitespace-normal">
                                    <p className="font-medium">{row.title}</p>
                                    <p className="font-mono text-sm text-muted-foreground">
                                        {row.slug}
                                    </p>
                                </TableCell>
                                <TableCell>{KIND_LABELS[row.kind]}</TableCell>
                                <TableCell>{describePost(row, now)}</TableCell>
                                <TableCell>
                                    {row.publish_at
                                        ? formatTime(row.publish_at)
                                        : "Chưa đặt"}
                                </TableCell>
                                <TableCell>
                                    {`${row.updated_by}, ${formatTime(row.updated_at)}`}
                                </TableCell>
                                <TableCell>
                                    <Button
                                        variant="outline"
                                        onClick={() => setForm(formOf(row))}
                                    >
                                        Sửa
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
        </div>
    )
}
