import { describe, expect, it } from "vite-plus/test";
import {
  coverImageAlt,
  hasTaxonomyPages,
  languageTags,
  localeOf,
  locales,
  localizedEntryId,
  localizePath,
  nativeLanguageNames,
  ogLocales,
  pageStatus,
  sheetDescription,
  t,
  taxonomyName,
  workDescription,
  zoomLabel,
} from "#/config/i18n";
import { resolveDescription, resolveTitle, siteConfig } from "#/config/site";

describe("hasTaxonomyPages", () => {
  it("knows the category and tag pages exist in Japanese only", () => {
    expect(hasTaxonomyPages("ja")).toBe(true);
    expect(hasTaxonomyPages("en")).toBe(false);
  });
});

describe("taxonomyName", () => {
  it("names a category or tag by its label in Japanese and its key in English", () => {
    const camera = { title: "Camera", label: "カメラ" };

    expect(taxonomyName(camera, "ja")).toBe("カメラ");
    expect(taxonomyName(camera, "en")).toBe("Camera");
  });
});

describe("localeOf", () => {
  it("is English under the /en prefix", () => {
    expect(localeOf("/en")).toBe("en");
    expect(localeOf("/en/about")).toBe("en");
    expect(localeOf("/en/blog/posts/b19rznx")).toBe("en");
  });

  it("reads the paths a build reports, which end in .html", () => {
    expect(localeOf("/en.html")).toBe("en");
    expect(localeOf("/en/about.html")).toBe("en");
    expect(localeOf("/about.html")).toBe("ja");
  });

  it("is Japanese everywhere else", () => {
    expect(localeOf("/")).toBe("ja");
    expect(localeOf("/about")).toBe("ja");
    expect(localeOf("/entry")).toBe("ja");
  });

  it("ignores a locale code further down the path", () => {
    expect(localeOf("/notes/tags/en")).toBe("ja");
    expect(localeOf("/art/works/en.html")).toBe("ja");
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

  it("localizes a route pattern and a file path the same way", () => {
    expect(localizePath("/blog/posts/[id]", "en")).toBe("/en/blog/posts/[id]");
    expect(localizePath("/blog/[...page]", "en")).toBe("/en/blog/[...page]");
    expect(localizePath("/rss.xml", "en")).toBe("/en/rss.xml");
  });

  it("leaves a path that only starts with the letters of the prefix", () => {
    expect(localizePath("/entry", "ja")).toBe("/entry");
    expect(localizePath("/entry", "en")).toBe("/en/entry");
  });
});

describe("localizedEntryId", () => {
  it("names a translation by the directory of its language", () => {
    expect(localizedEntryId("about", "ja")).toBe("about");
    expect(localizedEntryId("about", "en")).toBe("en/about");
  });
});

describe("ui strings", () => {
  it("has a non-empty string for every key in every language", () => {
    expect.hasAssertions();

    for (const locale of locales) {
      expect(Object.values(t(locale)).every((value) => value.length > 0)).toBe(true);
      expect(nativeLanguageNames[locale].length).toBeGreaterThan(0);
      expect(ogLocales[locale]).toMatch(/^[a-z]{2}_[A-Z]{2}$/u);
      expect(languageTags[locale]).toMatch(/^[a-z]{2}-[A-Z]{2}$/u);
      expect(pageStatus[locale](2, 5)).toMatch(/2.*5|5.*2/u);
      expect(workDescription[locale]("Harbor", 2024)).toMatch(/Harbor.*2024/u);
      expect(sheetDescription[locale]("Series", "03", 2024)).toMatch(
        /Series.*03.*2024|03.*Series.*2024/u,
      );
    }
  });
});

describe("zoomLabel / coverImageAlt", () => {
  it("carries the alt and the title in the order of the language", () => {
    expect(zoomLabel.ja("猫")).toBe("拡大表示: 猫");
    expect(zoomLabel.en("A cat")).toBe("Zoom in: A cat");
    expect(coverImageAlt.ja("記事")).toBe("記事のカバー画像");
    expect(coverImageAlt.en("A post")).toBe("Cover image of A post");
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
