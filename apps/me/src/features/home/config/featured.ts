/**
 * What the Works tiles of the home page show, chosen by hand. In each list
 * the first entry takes the large tile. A name that matches nothing stops
 * the build (`pickByKey`), so a renamed work cannot quietly leave a hole.
 */
export const featured = {
  /** Slugs from `art-content/works/works.yaml`. */
  art: ["peace-of-hell", "landscape", "landscape-2"],
  /** One sheet: a series slug from `art-content/fashion/fashion.yaml` and the sheet's number. */
  fashion: { series: "series-4", sheet: 9 },
  /**
   * Blog posts by id. A tile shows the first image of its post, or the image
   * named here, a file in the post's directory. The first post's tile is that
   * picture alone, so it needs one.
   */
  sewing: [{ id: "b1mdrmc" }, { id: "b1ppzqs" }, { id: "b1xyhak", image: "04.jpg" }],
} as const;
