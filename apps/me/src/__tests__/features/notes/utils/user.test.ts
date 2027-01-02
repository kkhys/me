import type { CollectionEntry } from "astro:content";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

vi.mock("astro:content", () => ({
  getCollection: vi.fn<typeof import("astro:content").getCollection>(),
}));

const mockUsers: CollectionEntry<"noteUsers">[] = [
  {
    id: "kkhys",
    collection: "noteUsers",
    data: {
      slug: "kkhys",
      name: "Keisuke Hayashi",
      avatar: "profile.jpg",
    },
  },
  {
    id: "testuser",
    collection: "noteUsers",
    data: {
      slug: "testuser",
      name: "Test User",
      avatar: "profile.jpg",
    },
  },
  {
    id: "blog-feed",
    collection: "noteUsers",
    data: {
      slug: "blog-feed",
      name: "Blog Feed",
      avatar: "bot.webp",
    },
  },
  {
    id: "oss-project",
    collection: "noteUsers",
    data: {
      slug: "oss-project",
      name: "OSS Project",
      avatar: "oss-bot.webp",
    },
  },
];

describe("getUserBySlug", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/user");
  });

  test("should return user by slug", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getUserBySlug } = await import("#/features/notes/utils/user");
    const result = await getUserBySlug("kkhys");

    expect(result).toBeDefined();
    expect(result?.data.name).toBe("Keisuke Hayashi");
    expect(result?.data.slug).toBe("kkhys");
  });

  test("should return undefined for unknown slug", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getUserBySlug } = await import("#/features/notes/utils/user");
    const result = await getUserBySlug("nonexistent");

    expect(result).toBeUndefined();
  });

  test("should cache getCollection call across multiple lookups", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getUserBySlug } = await import("#/features/notes/utils/user");
    await getUserBySlug("kkhys");
    await getUserBySlug("testuser");
    await getUserBySlug("nonexistent");

    expect(getCollection).toHaveBeenCalledTimes(1);
  });
});

describe("getAuthorInfo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/user");
  });

  test("should return display name and avatar for known user", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAuthorInfo } = await import("#/features/notes/utils/user");
    const result = await getAuthorInfo("kkhys");

    expect(result.name).toBe("Keisuke Hayashi");
    expect(result.avatar).toBeDefined();
  });

  test("should fallback to slug as name for unknown user", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAuthorInfo } = await import("#/features/notes/utils/user");
    const result = await getAuthorInfo("unknown");

    expect(result.name).toBe("unknown");
    // Falls back to default avatar (profile.jpg)
    expect(result.avatar).toBeDefined();
  });

  test("should return correct info for different users", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAuthorInfo } = await import("#/features/notes/utils/user");
    const kkhys = await getAuthorInfo("kkhys");
    const testuser = await getAuthorInfo("testuser");

    expect(kkhys.name).toBe("Keisuke Hayashi");
    expect(testuser.name).toBe("Test User");
  });
});

describe("getUserBySlug (bot user)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/user");
  });

  test("should return bot user by slug", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getUserBySlug } = await import("#/features/notes/utils/user");
    const result = await getUserBySlug("blog-feed");

    expect(result).toBeDefined();
    expect(result?.data.name).toBe("Blog Feed");
  });
});

describe("getUserBySlug (oss-project bot user)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/user");
  });

  test("should return oss-project bot user by slug", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getUserBySlug } = await import("#/features/notes/utils/user");
    const result = await getUserBySlug("oss-project");

    expect(result).toBeDefined();
    expect(result?.data.name).toBe("OSS Project");
  });
});

describe("getAvatarImage", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock("#/features/notes/utils/user");
  });

  test("should return avatar for existing file", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAvatarImage } = await import("#/features/notes/utils/user");
    const result = getAvatarImage("profile.jpg");

    expect(result).toBeDefined();
  });

  test("should return avatar for bot user", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAvatarImage } = await import("#/features/notes/utils/user");
    const result = getAvatarImage("bot.webp");

    expect(result).toBeDefined();
  });

  test("should return avatar for oss-project bot user", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAvatarImage } = await import("#/features/notes/utils/user");
    const result = getAvatarImage("oss-bot.webp");

    expect(result).toBeDefined();
  });

  test("should throw for missing avatar file", async () => {
    const { getCollection } = await import("astro:content");
    vi.mocked(getCollection).mockResolvedValue(mockUsers);

    const { getAvatarImage } = await import("#/features/notes/utils/user");

    expect(() => getAvatarImage("nonexistent.jpg")).toThrow("Avatar not found: nonexistent.jpg");
  });
});
