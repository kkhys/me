import type { APIRoute, GetStaticPaths } from "astro";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { selectConnections } from "#/features/blog/utils/connections";
import { createRings, toRingMarks, toRingPosts } from "#/features/blog/utils/rings";

export const getStaticPaths = (async () => {
  const entries = await getPublicBlogEntries();
  const map = createRings(toRingPosts(entries));

  return entries.flatMap((entry) => {
    const layers = selectConnections(entries, entry);

    return layers.length > 0
      ? [{ params: { id: entry.id }, props: { svg: map.overlay(entry.id, toRingMarks(layers)) } }]
      : [];
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ svg: string }> = ({ props }) =>
  new Response(props.svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8" } });
