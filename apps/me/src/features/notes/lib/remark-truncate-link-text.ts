import type { Root } from "mdast";
import { visit } from "unist-util-visit";

const MAX_LENGTH = 60;

export const truncateLinkText = (url: string): string => {
  try {
    const urlObj = new URL(url);
    const { hostname } = urlObj;
    const { pathname } = urlObj;
    const { search } = urlObj;
    const { hash } = urlObj;

    if (!pathname || pathname === "/") {
      return hostname;
    }

    const firstPart = pathname.split("/").find(Boolean);
    const truncated = `${hostname}/${firstPart}`;

    // プロトコルを除いた全体のパス (クエリとハッシュも含む)
    const fullPath = `${hostname}${pathname}${search}${hash}`;

    // 省略後の長さが MAX_LENGTH 以下で、かつ元のURLに続きがある場合のみ … を付ける
    // (パスが複数セグメント、またはクエリ/ハッシュがある場合)
    if (truncated.length <= MAX_LENGTH && fullPath.length > truncated.length) {
      return `${truncated}…`;
    }

    return truncated;
  } catch {
    return url;
  }
};

export const remarkTruncateLinkText =
  () =>
  (tree: Root): void => {
    visit(tree, "link", (node) => {
      if (!/^https?:\/\//iu.test(node.url)) {
        return;
      }

      const [firstChild] = node.children;
      if (node.children.length === 1 && firstChild?.type === "text") {
        const originalText = firstChild.value;

        if (/^https?:\/\//iu.test(originalText)) {
          firstChild.value = truncateLinkText(node.url);
        }
      }
    });
  };
