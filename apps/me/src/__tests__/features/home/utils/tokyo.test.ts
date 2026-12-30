import { describe, expect, it } from "vitest";
import { describeWeather, formatTokyoTime } from "#/features/home/utils/tokyo";

const forecast = (temperature: unknown, code: unknown) => ({
  current: { temperature_2m: temperature, weather_code: code },
});

describe("formatTokyoTime", () => {
  it("prints the time in Tokyo on a 24-hour clock", () => {
    expect(formatTokyoTime(new Date("2026-12-30T13:41:00Z"))).toBe("22:41");
    expect(formatTokyoTime(new Date("2026-12-30T15:05:00Z"))).toBe("00:05");
  });
});

describe("describeWeather", () => {
  it.each([
    [0, "Clear"],
    [1, "Clear"],
    [2, "Cloudy"],
    [3, "Cloudy"],
    [45, "Fog"],
    [51, "Rain"],
    [67, "Rain"],
    [71, "Snow"],
    [80, "Rain"],
    [85, "Snow"],
    [95, "Thunder"],
    [99, "Thunder"],
  ])("names code %i %s", (code, label) => {
    expect(describeWeather(forecast(5.6, code))).toBe(`6° ${label}`);
  });

  it("rounds the temperature", () => {
    expect(describeWeather(forecast(-0.4, 0))).toBe("0° Clear");
    expect(describeWeather(forecast(31.5, 0))).toBe("32° Clear");
  });

  it("returns undefined for anything that is not a forecast", () => {
    expect(describeWeather(null)).toBe(undefined);
    expect(describeWeather({})).toBe(undefined);
    expect(describeWeather({ current: null })).toBe(undefined);
    expect(describeWeather(forecast("5", 0))).toBe(undefined);
    expect(describeWeather(forecast(5, undefined))).toBe(undefined);
    expect(describeWeather(forecast(5, 120))).toBe(undefined);
  });
});
