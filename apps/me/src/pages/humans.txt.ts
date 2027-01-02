import type { APIRoute } from "astro";
import { me } from "#/config/site";

const lastUpdateDate = new Date();
const pad = (value: number): string => value.toString().padStart(2, "0");
const lastUpdate = [
  lastUpdateDate.getFullYear(),
  pad(lastUpdateDate.getMonth() + 1),
  pad(lastUpdateDate.getDate()),
].join("-");

const getHumansTxt = (): string => `# TXT for Human Beings

  ###
   ##
   ##  ##
   ## ##
   ####
   ## ##
   ##  ##

## TEAM

  Owner,
  Developer,
  Publisher,
  Writer:    ${me.name}
  Location:  Tokyo, Japan
  GitHub:    ${me.github.url}
  YouTube:   ${me.youtube}

## SITE

  Last update: ${lastUpdate}
  Language:    ja-JP
  Timezone:    JST
  Standards:   Astro, TypeScript, React
  Hosting:     Cloudflare Pages
`;

export const GET: APIRoute = () => new Response(getHumansTxt());
