import type { NextRequest } from "next/server"

import { API_MESSAGES } from "@/constants/api-messages"
import { readActor, refused, unavailable } from "@/lib/server/answers"
import { parseId } from "@/lib/server/game-data-api"
import { readObject } from "@/lib/server/watch-api"
import { withAdmin } from "@/lib/server/with-admin"
import { postProblem, postRow, type SitePostForm } from "@/lib/site-posts"
import { createAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

const UNIQUE_VIOLATION = "23505"
const MAX_POSTS = 200
const COLUMNS =
    "id, kind, slug, title, summary, body, image_url, link_url, sort_order, status, publish_at, updated_by, updated_at"

async function handleGet() {
    const { data, error } = await createAdminClient()
        .from("site_posts")
        .select(COLUMNS)
        .order("id", { ascending: false })
        .limit(MAX_POSTS)
    if (error) return unavailable("posts not listed", error.message)
    return Response.json({ rows: data })
}

/** Adds a post, or changes the one whose id is given. */
async function handlePost(request: NextRequest) {
    const body = await readObject(request)
    const problem = postProblem(body)
    if (problem) return refused("invalid_post", problem)
    const post = body as unknown as SitePostForm
    const actor = await readActor(request)
    const row = { ...postRow(post, new Date()), updated_by: actor }
    const table = createAdminClient().from("site_posts")
    const id = post.id === null ? null : parseId(String(post.id))
    if (post.id !== null && !id) return refused("gone")
    const { data, error } = await (id
        ? table.update(row).eq("id", id).select("id")
        : table.insert({ ...row, created_by: actor }).select("id"))
    if (error?.code === UNIQUE_VIOLATION) {
        return refused("slug_taken", API_MESSAGES.admin.slugTaken)
    }
    if (error) return unavailable("post not saved", error.message)
    if (data.length === 0) return refused("gone")
    return Response.json({ ok: true, id: data[0].id })
}

export const GET = withAdmin("operator", handleGet)
export const POST = withAdmin("operator", handlePost)
