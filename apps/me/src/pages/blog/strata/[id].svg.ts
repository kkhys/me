import type { APIRoute, GetStaticPaths } from "astro";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { selectStrata } from "#/features/blog/utils/strata";
import { createStrataMap, toMapMarks, toMapPosts } from "#/features/blog/utils/strata-map";

export const getStaticPaths = (async () => {
  const entries = await getPublicBlogEntries();
  const map = createStrataMap(toMapPosts(entries));

  return entries.flatMap((entry) => {
    const layers = selectStrata(entries, entry);

    return layers.length > 0
      ? [{ params: { id: entry.id }, props: { svg: map.overlay(entry.id, toMapMarks(layers)) } }]
      : [];
  });
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ svg: string }> = ({ props }) =>
  new Response(props.svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8" } });
