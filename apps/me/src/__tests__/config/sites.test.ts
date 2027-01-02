import { describe, expect, it } from "vite-plus/test";
import { sites } from "#/config/sites";

describe("sites", () => {
  it("uses unique https kkhys.me subdomains", () => {
    const hrefs = sites.map((site) => site.href);

    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs.map((href) => new URL(href).protocol)).toStrictEqual(hrefs.map(() => "https:"));
    expect(hrefs.every((href) => new URL(href).host.endsWith(".kkhys.me"))).toBe(true);
    expect(hrefs.map((href) => new URL(href).pathname)).toStrictEqual(hrefs.map(() => "/"));
  });

  it("has a unique label and a description for every site", () => {
    const labels = sites.map((site) => site.label);

    expect(new Set(labels).size).toBe(labels.length);
    expect(sites.every((site) => site.description.length > 0)).toBe(true);
    expect(sites.every((site) => site.descriptionEn.length > 0)).toBe(true);
  });
});
