import type { APIRoute } from "astro";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { createRings, toRingPosts } from "#/features/blog/utils/rings";

export const GET: APIRoute = async () =>
  new Response(createRings(toRingPosts(await getPublicBlogEntries())).ground, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
  });
