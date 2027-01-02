import { describe, expect, it } from "vite-plus/test";
import {
  formatTokyoTime,
  isWeatherKind,
  msUntilNextMinute,
  readWeather,
} from "#/features/home/utils/tokyo";

interface Forecast {
  current: { temperature_2m: unknown; weather_code: unknown; is_day: unknown };
}

const forecast = (temperature: unknown, code: unknown, isDay: unknown = 1): Forecast => ({
  current: { temperature_2m: temperature, weather_code: code, is_day: isDay },
});

describe("formatTokyoTime", () => {
  it("prints the time in Tokyo on a 24-hour clock", () => {
    expect(formatTokyoTime(new Date("2026-12-30T13:41:00Z"))).toBe("22:41");
    expect(formatTokyoTime(new Date("2026-12-30T15:05:00Z"))).toBe("00:05");
  });
});

describe("msUntilNextMinute", () => {
  it("counts down to the turn of the minute", () => {
    expect(msUntilNextMinute(Date.parse("2026-12-30T13:41:20.000Z"))).toBe(40_000);
    expect(msUntilNextMinute(Date.parse("2026-12-30T13:41:59.999Z"))).toBe(1);
  });

  it("waits a whole minute on the turn itself", () => {
    expect(msUntilNextMinute(Date.parse("2026-12-30T13:41:00.000Z"))).toBe(60_000);
  });
});

describe("readWeather", () => {
  it.each([
    [0, "sun"],
    [1, "sun"],
    [2, "cloud"],
    [3, "cloud"],
    [45, "fog"],
    [51, "rain"],
    [67, "rain"],
    [71, "snow"],
    [80, "rain"],
    [85, "snow"],
    [95, "thunder"],
    [99, "thunder"],
  ])("draws code %i as %s", (code, kind) => {
    expect(readWeather(forecast(5.6, code))).toStrictEqual({ kind, temperature: 6 });
  });

  it("draws a clear sky as the moon at night, and leaves other weather alone", () => {
    expect(readWeather(forecast(5, 0, 0))?.kind).toBe("moon");
    expect(readWeather(forecast(5, 61, 0))?.kind).toBe("rain");
    expect(readWeather(forecast(5, 0, undefined))?.kind).toBe("sun");
  });

  it("rounds the temperature", () => {
    expect(readWeather(forecast(-0.4, 0))?.temperature).toBe(-0);
    expect(readWeather(forecast(31.5, 0))?.temperature).toBe(32);
  });

  it("returns undefined for anything that is not a forecast", () => {
    expect(readWeather(null)).toBeUndefined();
    expect(readWeather({})).toBeUndefined();
    expect(readWeather({ current: null })).toBeUndefined();
    expect(readWeather(forecast("5", 0))).toBeUndefined();
    expect(readWeather(forecast(5, undefined))).toBeUndefined();
    expect(readWeather(forecast(5, 120))).toBeUndefined();
  });
});

describe("isWeatherKind", () => {
  it("accepts the kinds the tile can draw and nothing else", () => {
    expect(isWeatherKind("rain")).toBe(true);
    expect(isWeatherKind("toString")).toBe(false);
    expect(isWeatherKind(null)).toBe(false);
  });
});
