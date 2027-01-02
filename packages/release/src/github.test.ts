import { describe, expect, it } from "vite-plus/test";
import { buildReleaseBody, readString } from "./github";

const repo = { repoOwner: "kkhys", repoName: "me" };

describe("buildReleaseBody", () => {
  it("links the compare view when a previous tag exists", () => {
    const body = buildReleaseBody("2026.08.08", "2026.08.01", repo);

    expect(body).toContain("Automatic release for version 2026.08.08.");
    expect(body).toContain("https://github.com/kkhys/me/compare/2026.08.01...2026.08.08");
  });

  it("notes the absence of a previous release", () => {
    const body = buildReleaseBody("2026.08.08", null, repo);

    expect(body).toContain("(No previous release found for comparison.)");
  });

  it("treats an empty previous tag as none", () => {
    expect(buildReleaseBody("2026.08.08", "", repo)).toBe(
      buildReleaseBody("2026.08.08", null, repo),
    );
  });
});

describe("readString", () => {
  it("reads a string field of a response body", () => {
    expect(readString({ tag_name: "2026.08.01" }, "tag_name")).toBe("2026.08.01");
    expect(readString({ tag_name: "" }, "tag_name")).toBe("");
  });

  it("is undefined when the field is missing or not a string", () => {
    expect(readString({}, "tag_name")).toBeUndefined();
    expect(readString({ tag_name: 20_260_801 }, "tag_name")).toBeUndefined();
    expect(readString({ tag_name: null }, "tag_name")).toBeUndefined();
  });

  it("is undefined when the body is not an object", () => {
    expect(readString(null, "message")).toBeUndefined();
    expect(readString(undefined, "message")).toBeUndefined();
    expect(readString("Not Found", "message")).toBeUndefined();
  });
});
