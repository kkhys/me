import type { ErrorStatus, ResultStatusInput } from "@kkhys/search/runner";

const formatStatus = ({ query, total, shown, failed }: ResultStatusInput): string => {
  if (total === 0) {
    return `No posts match “${query}”`;
  }

  const results = total === 1 ? "1 result" : `${total} results`;
  const count = shown < total ? `Showing ${shown} of ${results}` : results;

  return failed > 0 ? `${count} (${failed} could not be loaded)` : count;
};

const errorStatus: ErrorStatus = {
  reload: "Search could not be loaded. Reload the page",
  render: "The results could not be shown",
};

export const englishStatus = { formatStatus, errorStatus };
