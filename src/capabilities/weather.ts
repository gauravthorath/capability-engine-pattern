import { z } from "zod";
import { defineCapability } from "../core/capability.js";

const CITY_COORDS: Record<string, { lat: number; lon: number; tz: string }> = {
  "san francisco": { lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" },
  london: { lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
  tokyo: { lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
  berlin: { lat: 52.52, lon: 13.405, tz: "Europe/Berlin" },
};

const weatherSchema = z.object({
  city: z
    .string()
    .min(2)
    .transform((value) => value.trim().toLowerCase()),
  units: z.enum(["celsius", "fahrenheit"]).default("celsius"),
});

type WeatherInput = z.infer<typeof weatherSchema>;

const pseudoForecast = (city: string, units: WeatherInput["units"]) => {
  const coords = CITY_COORDS[city];
  if (!coords) {
    throw new Error(`No coverage for city '${city}'`);
  }

  // Deterministic fake weather from coordinates — good enough for demos.
  const seed = Math.abs(Math.sin(coords.lat * coords.lon));
  const celsius = Math.round(12 + seed * 18);
  const temp = units === "fahrenheit" ? Math.round(celsius * 1.8 + 32) : celsius;

  const conditions = ["clear", "cloudy", "rain", "windy"][
    Math.floor(seed * 4) % 4
  ];

  return {
    city,
    temp,
    units,
    conditions,
    timezone: coords.tz,
    observedAt: new Date().toISOString(),
  };
};

export const weatherCapability = defineCapability({
  name: "get_weather",
  description: "Fetch current weather for a supported city",
  schema: weatherSchema,
  execute: async (input) => {
    const units = input.units ?? "celsius";
    const forecast = pseudoForecast(input.city, units);

    return {
      ...forecast,
      summary: `${forecast.city}: ${forecast.temp}°${units === "fahrenheit" ? "F" : "C"}, ${forecast.conditions}`,
    };
  },
});
