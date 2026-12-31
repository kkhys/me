/** The host of an address, as a link to it is labelled: `trends.kkhys.me`. */
export const hostOf = (href: string): string => new URL(href).host;
