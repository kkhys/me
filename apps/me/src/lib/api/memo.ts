import { NODE_ENV } from "astro:env/client";
import { blurDataUri } from "@kkhys/ui/blur-placeholder";
import { createResolvedCache } from "#/lib/api/cache";

export interface MemoImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export interface MemoAuthor {
  name: string;
  username: string;
  avatar: string;
}

export interface MemoPost {
  id: string;
  body: string;
  createdAt: string;
  author: MemoAuthor;
  tag: string | null;
  images: MemoImage[];
}

const MEMO_API = "https://memo.kkhys.me/api/posts";

const cache = createResolvedCache<MemoPost | null>();

export const getMemoPost = (id: string) =>
  cache(id, async () => {
    if (NODE_ENV !== "production" || process.env.CI) {
      return {
        id,
        body: "サンプルメモ投稿",
        createdAt: new Date().toISOString(),
        author: {
          name: "Keisuke Hayashi",
          username: "kkhys",
          avatar: "https://memo.kkhys.me/placeholder-avatar.jpg",
        },
        tag: null,
        images: [],
      };
    }

    try {
      const res = await fetch(`${MEMO_API}/${id}.json`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return null;
      return res.json() as Promise<MemoPost>;
    } catch {
      return null;
    }
  });

/**
 * A memo image's blur-up placeholder as a data URI, so it is there on the
 * first paint. Undefined when the image cannot be fetched or decoded while
 * building; the card then falls back to a URL placeholder.
 */
export const getMemoImagePlaceholder = async (src: string): Promise<string | undefined> => {
  try {
    const res = await fetch(src, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return undefined;
    return await blurDataUri(new Uint8Array(await res.arrayBuffer()));
  } catch {
    return undefined;
  }
};

/** Extract ID from memo.kkhys.me/post/[id] URL */
export const extractMemoId = (url: string): string | null => {
  const match = url.match(/^https?:\/\/memo\.kkhys\.me\/posts?\/([A-Z0-9]+)$/iu);
  return match?.[1] ?? null;
};
