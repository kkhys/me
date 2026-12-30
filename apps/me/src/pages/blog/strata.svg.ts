import type { APIRoute } from "astro";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { createStrataMap, toMapPosts } from "#/features/blog/utils/strata-map";

export const GET: APIRoute = async () =>
  new Response(createStrataMap(toMapPosts(await getPublicBlogEntries())).base, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
  });
