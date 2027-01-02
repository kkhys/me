import { describe, expect, it } from "vite-plus/test";
import {
  findImageReferences,
  IMAGE_HOST,
  imageAssetsPrefix,
  imageHostUrl,
  imagesOnR2,
  isRasterAsset,
  missingFromBucket,
  parseObjectList,
  planImages,
  rasterContentType,
  tallyWarm,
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

describe("findImageReferences", () => {
  it("splits references by where the URL points", () => {
    const html = `<img src="/_astro/card.abc_Z1.png"><source srcset="${IMAGE_HOST}/_astro/01.abc_a.avif 320w, ${IMAGE_HOST}/_astro/01.abc_b.avif 640w">`;

    expect(findImageReferences(html)).toStrictEqual({
      host: ["01.abc_a.avif", "01.abc_b.avif"],
      local: ["card.abc_Z1.png"],
    });
  });

  it("counts a reference made absolute against the site as local", () => {
    expect(
      findImageReferences('<meta content="https://kkhys.me/_astro/01.abc_Z1.jpg">'),
    ).toStrictEqual({
      host: [],
      local: ["01.abc_Z1.jpg"],
    });
  });

  it("counts only the image host's own origin as the host", () => {
    const html =
      '<img src="https://assets.kkhys.me.example.com/_astro/a.png"><img src="http://assets.kkhys.me/_astro/b.png">';

    expect(findImageReferences(html)).toStrictEqual({ host: [], local: ["a.png", "b.png"] });
  });

  it("reports a file referenced both ways in both lists", () => {
    const html = `<img src="/_astro/a.png"><img src="${IMAGE_HOST}/_astro/a.png">`;

    expect(findImageReferences(html)).toStrictEqual({ host: ["a.png"], local: ["a.png"] });
  });

  it("ignores scripts, styles and SVGs", () => {
    const html =
      '<script src="/_astro/page.B9z3XYQ5.js"></script><link href="/_astro/base.css"><img src="/_astro/arrow.svg">';

    expect(findImageReferences(html)).toStrictEqual({ host: [], local: [] });
  });

  it("ignores images outside the assets directory", () => {
    expect(
      findImageReferences('<img src="/api/gradient/home.jpg"><img src="/icon-192.png">'),
    ).toStrictEqual({ host: [], local: [] });
  });

  it("does not take a longer extension for a raster one", () => {
    expect(findImageReferences('"/_astro/a.png.map" "/_astro/b.jpg-large"')).toStrictEqual({
      host: [],
      local: [],
    });
  });

  it("reports a repeated reference once", () => {
    expect(
      findImageReferences('url(/_astro/a.png) url(/_astro/a.png) "/_astro/a.png"').local,
    ).toStrictEqual(["a.png"]);
  });

  it("decodes percent-encoded names, and keeps a malformed one as written", () => {
    const html = `<img src="${IMAGE_HOST}/_astro/%E5%86%99%E7%9C%9F.abc_Z1.avif"><img src="/_astro/%E0%A4%A.png">`;

    expect(findImageReferences(html)).toStrictEqual({
      host: ["写真.abc_Z1.avif"],
      local: ["%E0%A4%A.png"],
    });
  });

  it("honours another assets directory", () => {
    expect(findImageReferences('<img src="/assets.v2/a.webp">', "assets.v2").local).toStrictEqual([
      "a.webp",
    ]);
    expect(findImageReferences('<img src="/assetsXv2/a.webp">', "assets.v2").local).toStrictEqual(
      [],
    );
  });
});

describe("planImages", () => {
  it("sends host-referenced files to the bucket and takes them off Pages", () => {
    expect(
      planImages(["a.avif", "b.avif", "card.png"], {
        host: ["a.avif", "b.avif"],
        local: ["card.png"],
      }),
    ).toStrictEqual({ bucket: ["a.avif", "b.avif"], offPages: ["a.avif", "b.avif"], missing: [] });
  });

  it("keeps a file referenced both ways on Pages and in the bucket", () => {
    expect(planImages(["a.png"], { host: ["a.png"], local: ["a.png"] })).toStrictEqual({
      bucket: ["a.png"],
      offPages: [],
      missing: [],
    });
  });

  it("leaves a file no page references on Pages", () => {
    expect(planImages(["orphan.jpg"], { host: [], local: [] })).toStrictEqual({
      bucket: [],
      offPages: [],
      missing: [],
    });
  });

  it("reports a host reference the build did not write", () => {
    expect(planImages(["a.avif"], { host: ["a.avif", "gone.avif"], local: [] })).toStrictEqual({
      bucket: ["a.avif"],
      offPages: ["a.avif"],
      missing: ["gone.avif"],
    });
  });
});

describe("missingFromBucket", () => {
  it("returns the local files the bucket lacks, in order", () => {
    expect(missingFromBucket(["a.avif", "b.avif", "c.jpg"], ["b.avif", "old.avif"])).toStrictEqual([
      "a.avif",
      "c.jpg",
    ]);
  });

  it("returns nothing when the bucket has every file", () => {
    expect(missingFromBucket(["a.avif"], new Set(["a.avif"]))).toStrictEqual([]);
  });
});

describe("parseObjectList", () => {
  it("reads the keys of a complete page", () => {
    const xml =
      "<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>_astro/a.avif</Key></Contents><Contents><Key>_astro/b&amp;c.jpg</Key></Contents></ListBucketResult>";

    expect(parseObjectList(xml)).toStrictEqual({
      keys: ["_astro/a.avif", "_astro/b&c.jpg"],
      nextContinuationToken: undefined,
    });
  });

  it("returns the token of the next page while the list is truncated", () => {
    const xml =
      "<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>1a&lt;b</NextContinuationToken><Contents><Key>_astro/a.avif</Key></Contents></ListBucketResult>";

    expect(parseObjectList(xml)).toStrictEqual({
      keys: ["_astro/a.avif"],
      nextContinuationToken: "1a<b",
    });
  });

  it("ignores a token on a page that is not truncated", () => {
    const xml =
      "<ListBucketResult><IsTruncated>false</IsTruncated><NextContinuationToken>x</NextContinuationToken></ListBucketResult>";

    expect(parseObjectList(xml)).toStrictEqual({ keys: [], nextContinuationToken: undefined });
  });

  it("throws when a truncated page has no token", () => {
    expect(() =>
      parseObjectList("<ListBucketResult><IsTruncated>true</IsTruncated></ListBucketResult>"),
    ).toThrow("continuation token");
  });
});

describe("imageHostUrl", () => {
  it("is the address a deployed page uses", () => {
    expect(imageHostUrl("01.abc_Z1.avif")).toBe(`${IMAGE_HOST}/_astro/01.abc_Z1.avif`);
  });

  it("encodes the name and takes another assets directory", () => {
    expect(imageHostUrl("a b&c.jpg", "assets")).toBe(`${IMAGE_HOST}/assets/a%20b%26c.jpg`);
  });
});

describe("tallyWarm", () => {
  it("sorts the answers by what the cache did", () => {
    expect(
      tallyWarm(["MISS", "HIT", "hit", "EXPIRED", "REVALIDATED", "DYNAMIC", "", undefined]),
    ).toStrictEqual({ cached: 3, filled: 2, uncached: 2, failed: 1 });
  });

  it("counts nothing for no answers", () => {
    expect(tallyWarm([])).toStrictEqual({ cached: 0, filled: 0, uncached: 0, failed: 0 });
  });
});
