interface Featured {
  /** Slugs from `works.yaml`. The first takes the large tile. */
  art: readonly string[];
  /** One sheet: a series slug from `fashion.yaml` and the sheet's number. */
  fashion: { series: string; sheet: number };
  /**
   * Blog posts by id. A tile shows the first image of its post, or `image`,
   * a file in the post's directory. The first post's tile is that picture
   * alone, so it needs one.
   */
  sewing: readonly { id: string; image?: string }[];
}

/**
 * What the Works tiles of the home page show, chosen by hand. A name that
 * matches nothing stops the build (`pick`), so a renamed work cannot quietly
 * leave a hole.
 */
export const featured: Featured = {
  art: ["peace-of-hell", "landscape", "self-portrait"],
  fashion: { series: "series-4", sheet: 9 },
  sewing: [{ id: "b1mdrmc" }, { id: "b1ppzqs" }, { id: "b1xyhak", image: "04.jpg" }],
};

/**
 * The three tools whose icons the Tools tile stacks, by name, from the one in
 * front to the one at the back.
 */
export const featuredTools = ["Claude", "Orca", "Nix"] as const;

/** The same choice among the fixtures, which have other works and no sewing posts. */
export const fixtureFeatured: Featured = {
  art: ["sample-work-2", "sample-work"],
  fashion: { series: "sample-series", sheet: 1 },
  sewing: [],
};
