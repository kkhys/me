/**
 * `rel` for a link that opens in a new tab. The sister sites keep the
 * referrer, so their analytics see the visit came from here.
 */
export const externalRel = (href: string): "noopener" | "noreferrer" =>
  new URL(href).hostname.endsWith(".kkhys.me") ? "noopener" : "noreferrer";
