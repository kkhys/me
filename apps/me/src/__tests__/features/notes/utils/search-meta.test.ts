import { describe, expect, it } from "vite-plus/test";
import {
  buildAuthorMeta,
  buildAvatarMeta,
  buildDateMeta,
  buildDateTextMeta,
  buildDatetimeMeta,
  buildKindFilter,
} from "#/features/notes/utils/search-meta";

describe("buildAuthorMeta", () => {
  it("captures the author name element's text", () => {
    expect(buildAuthorMeta()).toBe("author");
  });
});

describe("buildDateMeta", () => {
  it("captures the visible date and the machine-readable datetime attribute", () => {
    expect(buildDateMeta()).toBe("date, datetime[datetime]");
  });
});

describe("buildDateTextMeta / buildDatetimeMeta", () => {
  // The note's own page prints the time of day inside the <time>, so the two
  // captures sit on different elements there.
  it("split the date capture into the element text and the datetime attribute", () => {
    expect(buildDateTextMeta()).toBe("date");
    expect(buildDatetimeMeta()).toBe("datetime[datetime]");
  });
});

describe("buildAvatarMeta", () => {
  it("inlines the resolved avatar URL, colons and query string included", () => {
    expect(buildAvatarMeta("/_astro/profile.abc123_ZyX.webp")).toBe(
      "avatar:/_astro/profile.abc123_ZyX.webp",
    );
    expect(buildAvatarMeta("/_image?href=%2Fsrc%2Fassets%2Fprofile.jpg&w=54&h=54&f=webp")).toMatch(
      /^avatar:\/_image\?href=/u,
    );
  });
});

describe("buildKindFilter", () => {
  it("tags the page as a note, the filter the note dialog searches under", () => {
    expect(buildKindFilter()).toBe("kind:note");
  });
});
