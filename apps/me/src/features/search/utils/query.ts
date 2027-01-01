import type { PagefindSearchOptions } from "@kkhys/search/types";
import { categoryTitles } from "#/features/blog/config/category";
import { searchConfig } from "#/features/search/config";

// The index also holds the notes (searched from /notes, under a filter of
// their own). Every post has a category and nothing else does, so "any
// category" is what keeps an unfiltered search to posts.
export const buildSearchOptions = (category: string | undefined): PagefindSearchOptions => ({
  filters: {
    [searchConfig.filterKey]:
      category === undefined || category === "" ? { any: [...categoryTitles] } : category,
  },
});
