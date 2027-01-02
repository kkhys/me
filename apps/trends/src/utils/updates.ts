/* Group id of the product release notes: the h2 anchor and the first segment
   of its row anchors ({UPDATES_ID}-{product}-{rank}), the way a market id is. */
export const UPDATES_ID = "updates";
export const UPDATES_LABEL = "アップデート";

interface ProductRef {
  label: string;
  status: "ok" | "error" | "skipped";
  items: readonly unknown[];
}

/* Products with rows, or a failure worth showing, render as cards; the rest
   are named in one 更新なし line, so a quiet day is not seven empty cards. */
export const splitProducts = <T extends ProductRef>(
  products: readonly T[],
): { active: T[]; quiet: string[] } => ({
  active: products.filter((product) => product.items.length > 0 || product.status !== "ok"),
  quiet: products
    .filter((product) => product.items.length === 0 && product.status === "ok")
    .map((product) => product.label),
});
