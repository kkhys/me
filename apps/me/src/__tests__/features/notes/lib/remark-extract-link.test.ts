import { remark } from "remark";
import { describe, expect, it } from "vite-plus/test";
import { createVFile } from "#/__fixtures__/notes/vfile-helpers";
import { remarkExtractLink } from "#/features/notes/lib/remark-extract-link";

const processContent = async (content: string): Promise<unknown> => {
  const result = await remark().use(remarkExtractLink).process(content);
  return result.data.astro?.frontmatter?.firstExternalLink;
};

describe("remarkExtractLink", () => {
  describe("external links", () => {
    it("should extract first HTTP link", async () => {
      const content = "This is [a link](http://example.com) and more text.";
      const link = await processContent(content);

      expect(link).toBe("http://example.com");
    });

    it("should extract first HTTPS link", async () => {
      const content = "This is [a link](https://example.com) and more text.";
      const link = await processContent(content);

      expect(link).toBe("https://example.com");
    });

    it("should extract only the first external link when multiple links exist", async () => {
      const content = "First [link](https://first.com) and second [link](https://second.com)";
      const link = await processContent(content);

      expect(link).toBe("https://first.com");
    });

    it("should handle HTTP protocol in uppercase", async () => {
      const content = "Link with [uppercase](HTTP://EXAMPLE.COM)";
      const link = await processContent(content);

      expect(link).toBe("HTTP://EXAMPLE.COM");
    });

    it("should handle HTTPS protocol in uppercase", async () => {
      const content = "Link with [uppercase](HTTPS://EXAMPLE.COM)";
      const link = await processContent(content);

      expect(link).toBe("HTTPS://EXAMPLE.COM");
    });

    it("should handle mixed case protocol", async () => {
      const content = "Link with [mixed case](HtTpS://example.com)";
      const link = await processContent(content);

      expect(link).toBe("HtTpS://example.com");
    });
  });

  describe("internal and relative links", () => {
    it("should ignore relative links", async () => {
      const content = "This is [a relative link](/path/to/page) and text.";
      const link = await processContent(content);

      expect(link).toBeNull();
    });

    it("should ignore hash links", async () => {
      const content = "This is [an anchor](#section) and text.";
      const link = await processContent(content);

      expect(link).toBeNull();
    });

    it("should ignore relative path links", async () => {
      const content = "This is [a path](./relative/path) and text.";
      const link = await processContent(content);

      expect(link).toBeNull();
    });

    it("should extract external link when mixed with internal links", async () => {
      const content = "Internal [link](/page) and external [link](https://example.com)";
      const link = await processContent(content);

      expect(link).toBe("https://example.com");
    });
  });

  describe("no links", () => {
    it("should return null when no links exist", async () => {
      const content = "This is just plain text without any links.";
      const link = await processContent(content);

      expect(link).toBeNull();
    });

    it("should return null for empty content", async () => {
      const content = "";
      const link = await processContent(content);

      expect(link).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("should handle content with multiple paragraphs", async () => {
      const content = `
First paragraph with [internal link](/page).

Second paragraph with [external link](https://example.com).
      `.trim();
      const link = await processContent(content);

      expect(link).toBe("https://example.com");
    });

    it("should handle links in lists", async () => {
      const content = `
- Item 1 with [internal link](/page)
- Item 2 with [external link](https://example.com)
      `.trim();
      const link = await processContent(content);

      expect(link).toBe("https://example.com");
    });

    it("should handle links with query parameters", async () => {
      const content = "Link with [params](https://example.com?foo=bar&baz=qux)";
      const link = await processContent(content);

      expect(link).toBe("https://example.com?foo=bar&baz=qux");
    });

    it("should handle links with hash fragments", async () => {
      const content = "Link with [fragment](https://example.com#section)";
      const link = await processContent(content);

      expect(link).toBe("https://example.com#section");
    });
  });

  describe("data structure of the VFile", () => {
    it("should create astro.frontmatter structure when it doesn't exist", async () => {
      const processor = remark().use(remarkExtractLink);
      const result = await processor.process("[link](https://example.com)");

      expect(result.data.astro).toBeDefined();
      expect(result.data.astro?.frontmatter).toBeDefined();
      expect(result.data.astro?.frontmatter?.firstExternalLink).toBe("https://example.com");
    });

    it("should handle VFile with existing astro but no frontmatter", async () => {
      const processor = remark().use(remarkExtractLink);
      const file = createVFile("[link](https://example.com)", {
        astro: {},
      });

      const result = await processor.process(file);

      expect(result.data.astro?.frontmatter).toBeDefined();
      expect(result.data.astro?.frontmatter?.firstExternalLink).toBe("https://example.com");
    });

    it("should handle VFile with existing astro and frontmatter", async () => {
      const processor = remark().use(remarkExtractLink);
      const file = createVFile("[link](https://example.com)", {
        astro: {
          frontmatter: {
            existingField: "value",
          },
        },
      });

      const result = await processor.process(file);

      expect(result.data.astro?.frontmatter?.existingField).toBe("value");
      expect(result.data.astro?.frontmatter?.firstExternalLink).toBe("https://example.com");
    });
  });
});
