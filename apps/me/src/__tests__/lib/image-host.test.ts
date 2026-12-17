import { describe, expect, it } from "vitest";
import {
  findLocalImageReferences,
  IMAGE_HOST,
  imageAssetsPrefix,
  imagesOnR2,
  isRasterAsset,
  missingFromBucket,
  parseObjectList,
  rasterContentType,
} from "#/lib/image-host";

describe("isRasterAsset", () => {
  it.each(["01.abc_Z1.avif", "02.abc.jpg", "03.JPEG", "icon.png", "profile.webp"])(
    "accepts %s",
    (name) => {
      expect(isRasterAsset(name)).toBe(true);
    },
  );

  it.each(["page.B9z3XYQ5.js", "base-layout.css", "arrow.svg", "avif", "font.woff2"])(
    "rejects %s",
    (name) => {
      expect(isRasterAsset(name)).toBe(false);
    },
  );
});

describe("rasterContentType", () => {
  it("maps each extension to its media type", () => {
    expect(rasterContentType("a.avif")).toBe("image/avif");
    expect(rasterContentType("a.jpg")).toBe("image/jpeg");
    expect(rasterContentType("a.JPEG")).toBe("image/jpeg");
    expect(rasterContentType("a.png")).toBe("image/png");
    expect(rasterContentType("a.webp")).toBe("image/webp");
  });

  it("throws for a file that is not a raster image", () => {
    expect(() => rasterContentType("a.svg")).toThrow("Not a raster image: a.svg");
  });
});

describe("imagesOnR2", () => {
  it("is on only for the exact flag value", () => {
    expect(imagesOnR2({ IMAGES_ON_R2: "true" })).toBe(true);
    expect(imagesOnR2({ IMAGES_ON_R2: "1" })).toBe(false);
    expect(imagesOnR2({})).toBe(false);
  });
});

describe("imageAssetsPrefix", () => {
  it("sends raster images to the image host and leaves the rest root-relative", () => {
    const prefix = imageAssetsPrefix();
    expect(prefix.avif).toBe(IMAGE_HOST);
    expect(prefix.jpg).toBe(IMAGE_HOST);
    expect(prefix.jpeg).toBe(IMAGE_HOST);
    expect(prefix.png).toBe(IMAGE_HOST);
    expect(prefix.webp).toBe(IMAGE_HOST);
    expect(prefix.fallback).toBe("/");
    expect(prefix.js).toBeUndefined();
    expect(prefix.svg).toBeUndefined();
  });
});

describe("findLocalImageReferences", () => {
  it("finds root-relative raster files of the assets directory", () => {
    const html =
      '<img src="/_astro/01.abc_Z1.jpg"><source srcset="/_astro/01.abc_a.avif 320w, /_astro/01.abc_b.avif 640w">';
    expect(findLocalImageReferences(html)).toEqual([
      "/_astro/01.abc_Z1.jpg",
      "/_astro/01.abc_a.avif",
      "/_astro/01.abc_b.avif",
    ]);
  });

  it("ignores references through the image host", () => {
    const html = `<img src="${IMAGE_HOST}/_astro/01.abc_Z1.jpg" srcset="${IMAGE_HOST}/_astro/01.abc_a.avif 320w">`;
    expect(findLocalImageReferences(html)).toEqual([]);
  });

  it("finds a reference made absolute against the site", () => {
    expect(
      findLocalImageReferences('<meta content="https://kkhys.me/_astro/01.abc_Z1.jpg">'),
    ).toEqual(["/_astro/01.abc_Z1.jpg"]);
  });

  it("ignores scripts, styles and SVGs", () => {
    const html =
      '<script src="/_astro/page.B9z3XYQ5.js"></script><link href="/_astro/base.css"><img src="/_astro/arrow.svg">';
    expect(findLocalImageReferences(html)).toEqual([]);
  });

  it("ignores images outside the assets directory", () => {
    expect(
      findLocalImageReferences('<img src="/api/og/default.png"><img src="/icon-192.png">'),
    ).toEqual([]);
  });

  it("reports a repeated reference once", () => {
    expect(
      findLocalImageReferences('url(/_astro/a.png) url(/_astro/a.png) "/_astro/a.png"'),
    ).toEqual(["/_astro/a.png"]);
  });

  it("honours another assets directory", () => {
    expect(findLocalImageReferences('<img src="/assets.v2/a.webp">', "assets.v2")).toEqual([
      "/assets.v2/a.webp",
    ]);
    expect(findLocalImageReferences('<img src="/assetsXv2/a.webp">', "assets.v2")).toEqual([]);
  });
});

describe("missingFromBucket", () => {
  it("returns the local files the bucket lacks, in order", () => {
    expect(missingFromBucket(["a.avif", "b.avif", "c.jpg"], ["b.avif", "old.avif"])).toEqual([
      "a.avif",
      "c.jpg",
    ]);
  });

  it("returns nothing when the bucket has every file", () => {
    expect(missingFromBucket(["a.avif"], new Set(["a.avif"]))).toEqual([]);
  });
});

describe("parseObjectList", () => {
  it("reads the keys of a complete page", () => {
    const xml =
      "<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>_astro/a.avif</Key></Contents><Contents><Key>_astro/b&amp;c.jpg</Key></Contents></ListBucketResult>";
    expect(parseObjectList(xml)).toEqual({
      keys: ["_astro/a.avif", "_astro/b&c.jpg"],
      nextContinuationToken: undefined,
    });
  });

  it("returns the token of the next page while the list is truncated", () => {
    const xml =
      "<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>1a&lt;b</NextContinuationToken><Contents><Key>_astro/a.avif</Key></Contents></ListBucketResult>";
    expect(parseObjectList(xml)).toEqual({
      keys: ["_astro/a.avif"],
      nextContinuationToken: "1a<b",
    });
  });

  it("ignores a token on a page that is not truncated", () => {
    const xml =
      "<ListBucketResult><IsTruncated>false</IsTruncated><NextContinuationToken>x</NextContinuationToken></ListBucketResult>";
    expect(parseObjectList(xml)).toEqual({ keys: [], nextContinuationToken: undefined });
  });

  it("throws when a truncated page has no token", () => {
    expect(() =>
      parseObjectList("<ListBucketResult><IsTruncated>true</IsTruncated></ListBucketResult>"),
    ).toThrow("continuation token");
  });
});
