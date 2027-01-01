import { extractTag } from "#/utils/xml";

export interface RssItem {
  title: string;
  link: string;
  guid: string;
  pubDate: string;
}

export const parseRssItems = (xml: string): RssItem[] => {
  const items: RssItem[] = [];
  const itemBlocks = xml.match(/<item>([\s\S]*?)<\/item>/gu);

  if (!itemBlocks) return items;

  for (const block of itemBlocks) {
    const content = block.replaceAll(/<\/?item>/gu, "");

    const title = extractTag(content, "title");
    const link = extractTag(content, "link");
    const guid = extractTag(content, "guid");
    const pubDate = extractTag(content, "pubDate");

    if (
      title !== undefined &&
      title !== "" &&
      link !== undefined &&
      link !== "" &&
      guid !== undefined &&
      guid !== "" &&
      pubDate !== undefined &&
      pubDate !== ""
    ) {
      items.push({ title, link, guid, pubDate });
    }
  }

  return items;
};

export const generateRssEntryId = (guid: string, prefix = "rss"): string => {
  const slug = guid.replace(/\/$/u, "").split("/").pop();
  return `${prefix}-${slug}`;
};
