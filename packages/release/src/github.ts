/** The string at `key` of a GitHub API response body, which arrives untyped. */
export const readString = (body: unknown, key: string): string | undefined => {
  if (typeof body !== "object" || body === null) return undefined;
  const value: unknown = Reflect.get(body, key);
  return typeof value === "string" ? value : undefined;
};

/** Compose the GitHub Release body, linking the previous release's compare view when one exists. */
export const buildReleaseBody = (
  version: string,
  previousTag: string | null,
  { repoOwner, repoName }: { repoOwner: string; repoName: string },
): string => {
  const body = `Automatic release for version ${version}.`;
  if (previousTag === null || previousTag === "")
    return `${body}\n\n(No previous release found for comparison.)`;

  const compareUrl = `https://github.com/${repoOwner}/${repoName}/compare/${previousTag}...${version}`;
  return `${body}\n\n[View changes since ${previousTag}](${compareUrl})`;
};
