import { render } from "astro:content";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mockNotes } from "#/__fixtures__/notes/note-collection";
import { renderNote } from "#/features/notes/utils/render";

vi.mock("astro:content", () => ({
  render: vi.fn<typeof render>(),
}));

type Rendered = Awaited<ReturnType<typeof render>>;

const rendered = (frontmatter: Record<string, unknown>): Rendered => ({
  Content: () => new Response(null),
  headings: [],
  remarkPluginFrontmatter: frontmatter,
});

const [note] = mockNotes;
if (note === undefined) {
  throw new Error("the fixture has no notes");
}

describe("renderNote", () => {
  beforeEach(() => {
    vi.mocked(render).mockReset();
  });

  it("returns the first external link the pipeline extracted", async () => {
    vi.mocked(render).mockResolvedValue(rendered({ firstExternalLink: "https://example.com" }));

    await expect(renderNote(note)).resolves.toMatchObject({
      firstExternalLink: "https://example.com",
    });
  });

  it("returns no link for a note without one", async () => {
    vi.mocked(render).mockResolvedValue(rendered({ firstExternalLink: null }));

    await expect(renderNote(note)).resolves.toMatchObject({ firstExternalLink: undefined });
  });

  it("throws when the note was rendered by another pipeline", async () => {
    vi.mocked(render).mockResolvedValue(rendered({}));

    await expect(renderNote(note)).rejects.toThrow(/note Markdown pipeline/u);
  });
});
