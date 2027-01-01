import { describe, expect, it } from "vitest";
import { nativeLanguageNames, locales, localizePath, ogLocales, t, toLocale } from "#/config/i18n";
import { resolveDescription, resolveTitle, siteConfig } from "#/config/site";

describe("toLocale", () => {
  it("keeps a configured locale", () => {
    expect(toLocale("en")).toBe("en");
    expect(toLocale("ja")).toBe("ja");
  });

  it("falls back to Japanese for anything else", () => {
    expect(toLocale(undefined)).toBe("ja");
    expect(toLocale("fr")).toBe("ja");
  });
});

describe("localizePath", () => {
  it("adds the prefix for English and none for Japanese", () => {
    expect(localizePath("/about", "en")).toBe("/en/about");
    expect(localizePath("/about", "ja")).toBe("/about");
    expect(localizePath("/blog/posts/b19rznx", "en")).toBe("/en/blog/posts/b19rznx");
  });

  it("starts from a path in either language", () => {
    expect(localizePath("/en/about", "ja")).toBe("/about");
    expect(localizePath("/en/about", "en")).toBe("/en/about");
  });

  it("maps the two home paths onto each other", () => {
    expect(localizePath("/", "en")).toBe("/en");
    expect(localizePath("/en", "ja")).toBe("/");
    expect(localizePath("/en", "en")).toBe("/en");
  });

  it("leaves a path that only starts with the letters of the prefix", () => {
    expect(localizePath("/entry", "ja")).toBe("/entry");
    expect(localizePath("/entry", "en")).toBe("/en/entry");
  });
});

describe("ui strings", () => {
  it("has a non-empty string for every key in every language", () => {
    for (const locale of locales) {
      expect(Object.values(t(locale)).every((value) => value.length > 0)).toBe(true);
      expect(nativeLanguageNames[locale].length).toBeGreaterThan(0);
      expect(ogLocales[locale]).toMatch(/^[a-z]{2}_[A-Z]{2}$/u);
    }
  });
});

describe("resolveTitle / resolveDescription", () => {
  it("defaults to Japanese", () => {
    expect(resolveTitle("About")).toBe(`About｜${siteConfig.title}`);
    expect(resolveDescription()).toBe(siteConfig.description);
  });

  it("uses the separator and the site description of the language", () => {
    expect(resolveTitle("About", "en")).toBe(`About | ${siteConfig.title}`);
    expect(resolveTitle(undefined, "en")).toBe(siteConfig.title);
    expect(resolveDescription(undefined, "en")).toBe(t("en").siteDescription);
    expect(resolveDescription("given", "en")).toBe("given");
  });
});
