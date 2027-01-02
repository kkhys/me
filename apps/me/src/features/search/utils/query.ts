import type { PagefindSearchOptions } from "@kkhys/search/types";
import { categoryTitles } from "#/features/blog/config/category";
import { searchConfig } from "#/features/search/config";

// The index also holds the notes (searched from /notes, under a filter of
// their own). Every post has a category and nothing else does, so "any
// category" is what keeps an unfiltered search to posts.
//
// Pagefind loads the index of the page's language, and the largest one when
// that language has none: an English page of a build without translations
// would list Japanese posts. Only English posts carry the language filter, so
// asking for it there finds nothing instead.
export const buildSearchOptions = (
  category: string | undefined,
  { english = false }: { english?: boolean } = {},
): PagefindSearchOptions => ({
  filters: {
    [searchConfig.filterKey]:
      category === undefined || category === "" ? { any: [...categoryTitles] } : category,
    ...(english && { [searchConfig.languageFilterKey]: "en" }),
  },
});
