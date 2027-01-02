import { getCollection } from "astro:content";
import { createOgResponse } from "@kkhys/og/handlers";
import type { GetStaticPaths, InferGetStaticPropsType } from "astro";
import sharp from "sharp";
import { renderLgtmImage } from "#/components/lgtm-image";

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

export const getStaticPaths = (async () => {
  const lgtmEntries = await getCollection("lgtm");

  return lgtmEntries.map((entry) => ({
    params: { id: entry.id },
    props: { entry },
  }));
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET = createOgResponse<Props>(async ({ props }) => {
  const lgtmImageBuffer = await renderLgtmImage(props.entry, OG_WIDTH);

  return sharp(lgtmImageBuffer)
    .resize(OG_WIDTH, OG_HEIGHT, {
      fit: "cover",
      position: "center",
    })
    .png()
    .toBuffer();
});
