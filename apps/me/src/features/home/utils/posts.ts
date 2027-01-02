const IMAGE_PATTERN = /!\[[^\]]*\]\(\.\/(?<file>[^\s)]+)/u;

/**
 * Where a post's cover lives, relative to the project root. A post has no
 * cover of its own: the first image it embeds stands in for one, unless
 * `file` names another image in the post's directory.
 */
export const coverPath = (
  filePath: string | undefined,
  body: string | undefined,
  file: string | undefined = body?.match(IMAGE_PATTERN)?.groups?.file,
): string | undefined => {
  if (filePath === undefined || filePath === "" || file === undefined || file === "") {
    return undefined;
  }
  return `${filePath.slice(0, filePath.lastIndexOf("/"))}/${file}`;
};

/** The glob entry for a project-relative path; glob keys are relative to the importing file. */
export const findByPath = <T>(
  modules: Record<string, T>,
  path: string | undefined,
): T | undefined =>
  path === undefined
    ? undefined
    : Object.entries(modules).find(([key]) => key.endsWith(`/${path}`))?.[1];

export interface PostLayout<T> {
  /** The large tile: the newest post that has a cover to fill it. */
  feature: T | undefined;
  wide: T[];
  thin: T[];
}

const WIDE_COUNT = 2;
const THIN_COUNT = 2;

/** How many of the newest posts the tiles draw from. */
export const NEWEST_COUNT = WIDE_COUNT + THIN_COUNT + 1;

/**
 * Split the newest posts over the tile sizes. Beside a feature stand four
 * bars: two posts, the random post and the link to the index. Without a
 * feature a post fewer is taken, so the same bars still fill their rows.
 */
export const layoutPosts = <T extends { cover: unknown }>(posts: readonly T[]): PostLayout<T> => {
  const newest = posts.slice(0, NEWEST_COUNT);
  const feature = newest.find(({ cover }) => cover !== undefined);
  const rest = feature
    ? newest.filter((post) => post !== feature)
    : newest.slice(0, WIDE_COUNT + THIN_COUNT);

  return { feature, wide: rest.slice(0, WIDE_COUNT), thin: rest.slice(WIDE_COUNT) };
};
