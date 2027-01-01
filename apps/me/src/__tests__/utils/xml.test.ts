import { describe, expect, it } from "vite-plus/test";
import { extractTag } from "#/utils/xml";

describe("extractTag", () => {
  it("returns the text of the first such tag, without its attributes", () => {
    expect(extractTag('<a><title type="text">One</title><title>Two</title></a>', "title")).toBe(
      "One",
    );
  });

  it("returns undefined for a missing or empty tag", () => {
    expect(extractTag("<a></a>", "title")).toBe(undefined);
    expect(extractTag("<title></title>", "title")).toBe(undefined);
    expect(extractTag("<title> \n </title>", "title")).toBe(undefined);
    expect(extractTag("<title><![CDATA[]]></title>", "title")).toBe(undefined);
  });

  it("unwraps CDATA", () => {
    expect(extractTag("<title><![CDATA[A & B]]></title>", "title")).toBe("A & B");
  });

  it("decodes the named entities in one pass", () => {
    expect(extractTag("<title>Tom &amp; Jerry &lt;3 &amp;lt;</title>", "title")).toBe(
      "Tom & Jerry <3 &lt;",
    );
  });

  it("decodes decimal and hexadecimal character references", () => {
    expect(extractTag("<title>Don&#39;t stop &#x1F600; &#X41;</title>", "title")).toBe(
      "Don't stop \u{1F600} A",
    );
  });

  it("leaves a reference that is no character as it was written", () => {
    expect(extractTag("<title>&#x110000; &unknown;</title>", "title")).toBe("&#x110000; &unknown;");
  });
});
