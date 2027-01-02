import { describe, expect, it } from "vite-plus/test";
import { me } from "#/config/site";
import type { TagTitle } from "#/features/blog/config/tag";
import { getBlogPostingSchema, websiteSchema } from "#/lib/json-ld";
import { ogImagePath } from "#/lib/og-gradient";

describe("websiteSchema", () => {
  it("has correct @context", () => {
    expect(websiteSchema["@context"]).toBe("https://schema.org");
  });

  it("has correct @type", () => {
    expect(websiteSchema["@type"]).toBe("WebSite");
  });

  it("has url from import.meta.env.SITE", () => {
    expect(websiteSchema.url).toBe("https://example.com");
  });

  it("has name and description", () => {
    expect(websiteSchema.name).toBe("Keisuke Hayashi");
    expect(websiteSchema.description).toBe("Keisuke Hayashiの個人サイト");
  });
});

describe("getBlogPostingSchema", () => {
  const baseData = {
    title: "Test Post",
    emoji: "🧪",
    category: "Tech" as const,
    publishedAt: new Date("2024-01-15T00:00:00Z"),
    status: "published" as const,
  };

  it("points an English post at its own address, image and language", () => {
    const schema = getBlogPostingSchema({
      id: "b19rznx",
      data: baseData,
      description: "An English description",
      locale: "en",
    });

    expect(schema.url).toBe("https://example.com/en/blog/posts/b19rznx");
    expect(schema.mainEntityOfPage).toEqual({
      "@type": "WebPage",
      "@id": "https://example.com/en/blog/posts/b19rznx",
    });
    expect(schema.image).toEqual({
      "@type": "ImageObject",
      url: `https://example.com${ogImagePath("/blog/posts/b19rznx")}`,
    });
    expect(schema.inLanguage).toBe("en-US");
  });

  it("returns correct BlogPosting schema", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: baseData,
      description: "A test blog post",
    });

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("BlogPosting");
    expect(schema.headline).toBe("Test Post");
    expect(schema.description).toBe("A test blog post");
  });

  it("throws error for invalid category", () => {
    // Cast past the literal type: the guard under test is runtime behavior.
    const invalidData = { ...baseData, category: "Invalid" as typeof baseData.category };
    expect(() =>
      getBlogPostingSchema({
        id: "test123",
        data: invalidData,
        description: "test",
      }),
    ).toThrow("Category not found: Invalid");
  });

  it("generates keywords from tags", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: { ...baseData, tags: ["TypeScript", "React"] },
      description: "test",
    });

    expect(schema.keywords).toContain("TypeScript");
    expect(schema.keywords).toContain("React");
  });

  it("falls back to raw tag title when tag is not found in config", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      // Cast past the literal type: the fallback under test is runtime behavior.
      data: { ...baseData, tags: ["NonExistentTag" as TagTitle] },
      description: "test",
    });

    expect(schema.keywords).toBe("NonExistentTag");
  });

  it("uses updatedAt for dateModified when available", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: {
        ...baseData,
        updatedAt: new Date("2024-06-01T00:00:00Z"),
      },
      description: "test",
    });

    expect(schema.dateModified).toBe("2024-06-01T00:00:00.000Z");
  });

  it("uses publishedAt for dateModified when updatedAt is absent", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: baseData,
      description: "test",
    });

    expect(schema.dateModified).toBe("2024-01-15T00:00:00.000Z");
    expect(schema.datePublished).toBe("2024-01-15T00:00:00.000Z");
  });

  it("includes correct URL with id", () => {
    const schema = getBlogPostingSchema({
      id: "abc123",
      data: baseData,
      description: "test",
    });

    expect(schema.url).toBe("https://example.com/blog/posts/abc123");
  });

  it("sets articleSection to category label", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: baseData,
      description: "test",
    });

    expect(schema.articleSection).toBe("プログラミング");
  });

  it("names the category and the tags in English on an English page", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: { ...baseData, tags: ["Camera"] as never },
      description: "test",
      locale: "en",
    });

    expect(schema.articleSection).toBe("Tech");
    expect(schema.keywords).toBe("Camera");
  });

  it("links the author to the profiles hosted outside this site", () => {
    const schema = getBlogPostingSchema({
      id: "test123",
      data: baseData,
      description: "test",
    });

    expect(schema.author).toMatchObject({
      sameAs: expect.arrayContaining([me.github.url, me.youtube]),
    });
  });
});
