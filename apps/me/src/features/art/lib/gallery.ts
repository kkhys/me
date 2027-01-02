import type { ImageMetadata } from "astro";
import { getCollection } from "astro:content";
// Resolved by the `#art-images` alias in astro.config.ts to either the
// art-content or the fixture image tree, so only one of them is bundled.
import { fashionModules, workModules } from "#art-images";
import { sortByOrder } from "#/features/art/utils/caption";
import { buildFashionSeries } from "#/features/art/utils/fashion";
import type { FashionSeries } from "#/features/art/utils/fashion";
import { buildWorks } from "#/features/art/utils/works";
import type { Work } from "#/features/art/utils/works";

export const loadWorks = async (): Promise<Work<ImageMetadata>[]> =>
  buildWorks(sortByOrder((await getCollection("artWorks")).map(({ data }) => data)), workModules);

export const loadFashionSeries = async (): Promise<FashionSeries<ImageMetadata>[]> =>
  buildFashionSeries(
    sortByOrder((await getCollection("artFashion")).map(({ data }) => data)),
    fashionModules,
  );
