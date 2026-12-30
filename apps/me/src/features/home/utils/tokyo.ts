const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The time of day in Tokyo, `HH:MM`, wherever the reader is. */
export const formatTokyoTime = (date: Date): string => timeFormat.format(date);

/** Open-Meteo's forecast for Tokyo, asked for the current temperature and weather code. */
export const TOKYO_WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=35.68&longitude=139.8&current=temperature_2m,weather_code";

// WMO weather interpretation codes, as Open-Meteo documents them, by the
// highest code of each kind of weather.
const WEATHER = [
  [1, "Clear"],
  [3, "Cloudy"],
  [48, "Fog"],
  [67, "Rain"],
  [77, "Snow"],
  [82, "Rain"],
  [86, "Snow"],
  [99, "Thunder"],
] as const;

/** `6° Cloudy` from a forecast response, or undefined when it is not one. */
export const describeWeather = (response: unknown): string | undefined => {
  const current =
    typeof response === "object" && response !== null && "current" in response
      ? response.current
      : undefined;
  if (typeof current !== "object" || current === null) return undefined;

  const { temperature_2m: temperature, weather_code: code } = current as Record<string, unknown>;
  if (typeof temperature !== "number" || typeof code !== "number") return undefined;

  const label = WEATHER.find(([highest]) => code <= highest)?.[1];
  return label && `${Math.round(temperature)}° ${label}`;
};
