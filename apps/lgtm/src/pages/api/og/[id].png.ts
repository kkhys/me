import { getCollection } from "astro:content";
import { createOgResponse } from "@kkhys/og/handlers";
import type { GetStaticPaths, InferGetStaticPropsType } from "astro";
import sharp from "sharp";
import { renderLgtmImage } from "#/components/lgtm-image";

export const getStaticPaths = (async () => {
  const lgtmEntries = await getCollection("lgtm");

  return lgtmEntries.map((entry) => ({
    params: { id: entry.id },
    props: { entry },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET = createOgResponse<Props>(async ({ props }) => {
  const lgtmImageBuffer = await renderLgtmImage(props.entry, 1200);

  return sharp(lgtmImageBuffer)
    .resize(1200, 630, {
      fit: "cover",
      position: "center",
    })
    .png()
    .toBuffer();
});
