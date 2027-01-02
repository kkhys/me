import { describe, expect, it } from "vite-plus/test";
import { formatDate, formatDateTime, formatTime } from "#/features/notes/utils/date";

describe("formatDate", () => {
  it("should format date as yyyy.MM.dd", () => {
    const date = new Date("2025-11-22T09:32:12Z");

    expect(formatDate(date)).toBe("2025.11.22");
  });

  it("should pad single digit month and day with zero", () => {
    const date = new Date("2025-01-05T00:00:00Z");

    expect(formatDate(date)).toBe("2025.01.05");
  });

  it("should handle end of year date", () => {
    const date = new Date("2025-12-31T23:59:59Z");

    expect(formatDate(date)).toBe("2025.12.31");
  });

  it("should handle start of year date", () => {
    const date = new Date("2025-01-01T00:00:00Z");

    expect(formatDate(date)).toBe("2025.01.01");
  });
});

describe("formatDateTime", () => {
  it("should format datetime as yyyy.MM.dd HH:mm:ss", () => {
    const date = new Date("2025-11-22T09:32:12Z");

    expect(formatDateTime(date)).toBe("2025.11.22 09:32:12");
  });

  it("should pad single digit values with zero", () => {
    const date = new Date("2025-01-05T01:02:03Z");

    expect(formatDateTime(date)).toBe("2025.01.05 01:02:03");
  });

  it("should handle midnight", () => {
    const date = new Date("2025-11-22T00:00:00Z");

    expect(formatDateTime(date)).toBe("2025.11.22 00:00:00");
  });

  it("should handle end of day", () => {
    const date = new Date("2025-11-22T23:59:59Z");

    expect(formatDateTime(date)).toBe("2025.11.22 23:59:59");
  });

  it("should handle noon time", () => {
    const date = new Date("2025-11-22T12:00:00Z");

    expect(formatDateTime(date)).toBe("2025.11.22 12:00:00");
  });
});

describe("formatTime", () => {
  it("should format the time of day as HH:mm, without seconds", () => {
    expect(formatTime(new Date("2025-11-22T09:32:12Z"))).toBe("09:32");
  });

  it("should pad single digit hours and minutes with zero", () => {
    expect(formatTime(new Date("2025-01-05T01:02:03Z"))).toBe("01:02");
  });

  it("should print the time as written, midnight and end of day included", () => {
    expect(formatTime(new Date("2025-11-22T00:00:00Z"))).toBe("00:00");
    expect(formatTime(new Date("2025-11-22T23:59:59Z"))).toBe("23:59");
  });
});
