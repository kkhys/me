const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The time of day in Tokyo, `HH:MM`, wherever the reader is. */
export const formatTokyoTime = (date: Date): string => timeFormat.format(date);

/** Open-Meteo's forecast for Tokyo, asked for what the map tile shows. */
export const TOKYO_WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=35.68&longitude=139.8&current=temperature_2m,weather_code,is_day";

/** The pictures the map tile can draw, and what each is called. */
export const WEATHER_NAMES = {
  sun: "Clear",
  moon: "Clear",
  cloud: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  thunder: "Thunder",
} as const;

export type WeatherKind = keyof typeof WEATHER_NAMES;

export const isWeatherKind = (value: unknown): value is WeatherKind =>
  typeof value === "string" && Object.hasOwn(WEATHER_NAMES, value);

export interface Weather {
  kind: WeatherKind;
  /** Whole degrees Celsius. */
  temperature: number;
}

// WMO weather interpretation codes, as Open-Meteo documents them, by the
// highest code of each kind of weather.
const KINDS = [
  [1, "clear"],
  [3, "cloud"],
  [48, "fog"],
  [67, "rain"],
  [77, "snow"],
  [82, "rain"],
  [86, "snow"],
  [99, "thunder"],
] as const;

/** The weather in a forecast response, or undefined when it is not one. */
export const readWeather = (response: unknown): Weather | undefined => {
  const current =
    typeof response === "object" && response !== null && "current" in response
      ? response.current
      : undefined;
  if (typeof current !== "object" || current === null) return undefined;

  const {
    temperature_2m: temperature,
    weather_code: code,
    is_day: isDay,
  } = current as Record<string, unknown>;
  if (typeof temperature !== "number" || typeof code !== "number") return undefined;

  const kind = KINDS.find(([highest]) => code <= highest)?.[1];
  if (!kind) return undefined;

  return {
    // A clear sky is the sun by day and the moon by night.
    kind: kind === "clear" ? (isDay === 0 ? "moon" : "sun") : kind,
    temperature: Math.round(temperature),
  };
};
