"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
    Field,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fromVietnamInput, toVietnamInput } from "@/lib/donate"
import {
    KIND_LABELS,
    type PostKind,
    postProblem,
    type PostStatus,
    renderBody,
    type SitePostForm,
    slugOf,
    STATUS_LABELS,
} from "@/lib/site-posts"
import { fetchAPI } from "@/services/api"

function Choice({
    id,
    label,
    options,
    value,
    onChange,
}: {
    id: string
    label: string
    options: Record<string, string>
    value: string
    onChange: (value: string) => void
}) {
    return (
        <Field id={id} label={label}>
            <select
                id={id}
                className={SELECT_CLASS}
                value={value}
                onChange={event => onChange(event.target.value)}
            >
                {Object.entries(options).map(([key, text]) => (
                    <option key={key} value={key}>
                        {text}
                    </option>
                ))}
            </select>
        </Field>
    )
}

export function PostForm({
    start,
    queryKey,
    onDone,
}: {
    start: SitePostForm
    queryKey: string[]
    onDone: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(start)
    const change = (patch: Partial<SitePostForm>) =>
        setForm(current => ({ ...current, ...patch }))
    const problem = form.title ? postProblem(form) : null
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.sitePosts, {
                method: "POST",
                body: JSON.stringify(form),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey })
            onDone()
        },
    })

    /** The address follows the title until the post is saved or the address is typed by hand. */
    function changeTitle(title: string) {
        const isFollowing =
            form.id === null && form.slug === slugOf(form.title)
        change(isFollowing ? { title, slug: slugOf(title) } : { title })
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    const text = (
        field: "slug" | "summary" | "image_url" | "link_url",
        label: string
    ) => (
        <Field id={`post-${field}`} label={label}>
            <Input
                id={`post-${field}`}
                value={form[field]}
                onChange={event => change({ [field]: event.target.value })}
            />
        </Field>
    )

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
                <Choice
                    id="post-kind"
                    label="Loại"
                    options={KIND_LABELS}
                    value={form.kind}
                    onChange={kind => change({ kind: kind as PostKind })}
                />
                <Choice
                    id="post-status"
                    label="Trạng thái"
                    options={STATUS_LABELS}
                    value={form.status}
                    onChange={status =>
                        change({ status: status as PostStatus })
                    }
                />
                <Field id="post-title" label="Tiêu đề">
                    <Input
                        id="post-title"
                        required
                        value={form.title}
                        onChange={event => changeTitle(event.target.value)}
                    />
                </Field>
                {text("slug", "Đường dẫn")}
                <Field
                    id="post-time"
                    label="Giờ đăng (giờ Việt Nam), để trống là ngay khi đăng"
                >
                    <Input
                        id="post-time"
                        type="datetime-local"
                        value={toVietnamInput(form.publish_at)}
                        onChange={event =>
                            change({
                                publish_at: fromVietnamInput(
                                    event.target.value
                                ),
                            })
                        }
                    />
                </Field>
                <NumberField
                    id="post-order"
                    label="Thứ tự, số nhỏ đứng trước"
                    value={form.sort_order}
                    onChange={sort_order => change({ sort_order })}
                />
                {text("image_url", "Địa chỉ ảnh")}
                {text("link_url", "Địa chỉ liên kết")}
            </div>
            {text("summary", "Tóm tắt")}
            <Field id="post-body" label="Nội dung">
                <Textarea
                    id="post-body"
                    rows={10}
                    value={form.body}
                    onChange={event => change({ body: event.target.value })}
                />
            </Field>
            <p className="text-sm text-muted-foreground">
                Dòng trống tách đoạn. Đầu dòng ghi ## để làm tiêu đề, ghi dấu -
                để làm danh sách. **Chữ đậm**, [chữ](https://địa-chỉ) là liên
                kết. Thẻ HTML gõ vào chỉ hiện thành chữ.
            </p>
            {form.body.trim() ? (
                <section
                    aria-label="Xem trước"
                    className="space-y-3 rounded-md border p-4 [&_a]:underline [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5"
                    dangerouslySetInnerHTML={{ __html: renderBody(form.body) }}
                />
            ) : null}
            {problem ? (
                <p role="alert" className="text-sm text-destructive">
                    {problem}
                </p>
            ) : null}
            <Problem error={save.error} />
            <div className="flex gap-2">
                <Button
                    type="submit"
                    disabled={save.isPending || problem !== null}
                >
                    Lưu
                </Button>
                <Button type="button" variant="outline" onClick={onDone}>
                    Đóng
                </Button>
            </div>
        </form>
    )
}
