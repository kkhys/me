import { z } from "astro/zod";
import { describe, expect, test, vi } from "vite-plus/test";
import { apiContext } from "#/__tests__/helpers/api-context";
import { GET } from "#/pages/api/ids.json";

vi.mock("astro:content", () => ({
  getCollection: vi.fn<
    () => Promise<{ id: string; collection: string; data: { image: string; animated: boolean } }[]>
  >(() =>
    Promise.resolve([
      {
        id: "01kcy2c0k82cmr4sy2ehadrfgk",
        collection: "lgtm",
        data: {
          image: "01.jpg",
          animated: false,
        },
      },
      {
        id: "01kczxdmaz63jrwfjcq8c1x2fj",
        collection: "lgtm",
        data: {
          image: "01.webp",
          animated: true,
        },
      },
    ]),
  ),
}));

vi.mock("#/components/lgtm-image", () => ({
  formatForEntry: (entry: { data: { animated: boolean } }) =>
    entry.data.animated ? "webp" : "avif",
}));

const bodySchema = z.object({
  ids: z.array(z.string()),
  // Strict, so a key the endpoint should not emit still fails the `toEqual` below.
  entries: z.array(z.strictObject({ id: z.string(), format: z.string() })),
  count: z.number(),
  updatedAt: z.string(),
});

describe("GET /api/ids.json", () => {
  test("should return 200 status with correct headers", async () => {
    const response = await GET(apiContext({ props: {} }));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400, must-revalidate");
  });

  test("should return valid JSON with correct structure", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    expect(data).toHaveProperty("ids");
    expect(data).toHaveProperty("entries");
    expect(data).toHaveProperty("count");
    expect(data).toHaveProperty("updatedAt");

    expect(Array.isArray(data.ids)).toBe(true);
    expect(Array.isArray(data.entries)).toBe(true);
    expect(typeof data.count).toBe("number");
    expect(typeof data.updatedAt).toBe("string");
  });

  test("should have consistent count with arrays length", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    expect(data.count).toBe(data.ids.length);
    expect(data.count).toBe(data.entries.length);
  });

  test("should return entries with format derived from animated flag", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    expect(data.entries).toEqual([
      { id: "01kcy2c0k82cmr4sy2ehadrfgk", format: "avif" },
      { id: "01kczxdmaz63jrwfjcq8c1x2fj", format: "webp" },
    ]);
  });

  test("should keep ids order aligned with entries order", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    expect(data.ids).toEqual(data.entries.map((entry) => entry.id));
  });

  test("should return valid ISO 8601 timestamp", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    const isoPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/u;
    expect(isoPattern.test(data.updatedAt)).toBe(true);

    const date = new Date(data.updatedAt);
    expect(date.toString()).not.toBe("Invalid Date");
  });

  test("should return lowercase ULIDs", async () => {
    const response = await GET(apiContext({ props: {} }));
    const text = await response.text();
    const data = bodySchema.parse(JSON.parse(text));

    const ulidPattern = /^[0123456789abcdefghjkmnpqrstvwxyz]{26}$/u;
    for (const id of data.ids) {
      expect(typeof id).toBe("string");
      expect(ulidPattern.test(id)).toBe(true);
    }

    expect(data.count).toBeGreaterThan(0);
  });
});
