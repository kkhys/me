import { createOgResponse } from "@kkhys/og/handlers";
import type { GetStaticPaths, InferGetStaticPropsType } from "astro";
import { opengraphImage } from "#/components/opengraph-image.tsx";
import { localeOf } from "#/config/i18n";
import { getPublicBlogEntries } from "#/features/blog/utils/entry";
import { getTranslatedPosts, withEnglishTitle } from "#/features/blog/utils/translation";

export const getStaticPaths = (async ({ routePattern }) => {
  const posts =
    localeOf(routePattern) === "en"
      ? (await getTranslatedPosts()).map((pair) =>
          Object.assign(withEnglishTitle(pair), { digest: pair.translation.digest }),
        )
      : await getPublicBlogEntries();

  return posts.map(({ id, data, digest }) => {
    const path = { params: { id }, props: { title: data.title } };

    return digest === undefined ? path : Object.assign(path, { cacheKey: digest });
  });
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET = createOgResponse<Props>(({ props }) => {
  const { title } = props;
  if (!title) {
    return Promise.resolve(new Response("Not found", { status: 404 }));
  }
  return opengraphImage({ title });
});
