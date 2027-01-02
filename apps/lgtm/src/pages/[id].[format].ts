import { getCollection } from "astro:content";
import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { CONTENT_TYPES, formatForEntry, renderLgtmImage } from "#/components/lgtm-image";

const DEFAULT_WIDTH = 800;

export const getStaticPaths = (async () => {
  const lgtmEntries = await getCollection("lgtm");
  if (import.meta.env.PROD && lgtmEntries.length === 0) {
    throw new Error("No lgtm entries to build: initialize the lgtm-content submodule");
  }

  return lgtmEntries.map((entry) => ({
    params: { id: entry.id, format: formatForEntry(entry) },
    props: { entry },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = async ({ props }) => {
  const { entry } = props;

  const image = await renderLgtmImage(entry, DEFAULT_WIDTH);

  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": CONTENT_TYPES[formatForEntry(entry)],
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};
