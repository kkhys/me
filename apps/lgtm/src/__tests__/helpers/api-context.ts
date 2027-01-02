import type { APIContext } from "astro";
import { createContext } from "astro/middleware";
import { SITE_URL } from "#/config/constants";

export const apiContext = <const Props extends Record<string, unknown>>({
  params = {},
  props,
}: {
  params?: Record<string, string>;
  props: Props;
}): APIContext<Props> =>
  Object.assign(createContext({ request: new Request(SITE_URL), params, defaultLocale: "en" }), {
    props,
  });
