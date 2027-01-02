import { createFaviconRoutes } from "@kkhys/og/handlers";
import { faviconStops } from "#/config/favicon";

const stops = faviconStops.map(({ offset, color }) => `${color} ${offset * 100}%`).join(", ");

export const { getStaticPaths, GET } = createFaviconRoutes(
  `linear-gradient(to bottom right, ${stops})`,
);
