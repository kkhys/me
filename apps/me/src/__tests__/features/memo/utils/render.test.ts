import { render } from "astro:content";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockMemos } from "#/__fixtures__/memo/memo-collection";
import { renderMemo } from "#/features/memo/utils/render";

vi.mock("astro:content", () => ({
  render: vi.fn<typeof import("astro:content").render>(),
}));

type Rendered = Awaited<ReturnType<typeof render>>;

const rendered = (frontmatter: Record<string, unknown>): Rendered =>
  ({
    Content: () => null,
    headings: [],
    remarkPluginFrontmatter: frontmatter,
  }) as unknown as Rendered;

const memo = mockMemos[0]!;

describe("renderMemo", () => {
  beforeEach(() => {
    vi.mocked(render).mockReset();
  });

  test("returns the first external link the pipeline extracted", async () => {
    vi.mocked(render).mockResolvedValue(rendered({ firstExternalLink: "https://example.com" }));

    await expect(renderMemo(memo)).resolves.toMatchObject({
      firstExternalLink: "https://example.com",
    });
  });

  test("returns no link for a memo without one", async () => {
    vi.mocked(render).mockResolvedValue(rendered({ firstExternalLink: null }));

    await expect(renderMemo(memo)).resolves.toMatchObject({ firstExternalLink: undefined });
  });

  test("throws when the memo was rendered by another pipeline", async () => {
    vi.mocked(render).mockResolvedValue(rendered({}));

    await expect(renderMemo(memo)).rejects.toThrow(/memo Markdown pipeline/u);
  });
});
