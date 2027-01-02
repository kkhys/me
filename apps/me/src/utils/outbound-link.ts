declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number>) => void };
  }
}

/**
 * The hostname a link leaves this site for, or undefined when it stays on
 * `origin` or is not a web link (`mailto:`, `tel:`, a malformed URL). Only
 * the hostname: a path or a query would report more about the reader's click
 * than the privacy policy covers.
 */
export const outboundHost = (href: string, origin: string): string | undefined => {
  try {
    const url = new URL(href, origin);
    const isWeb = url.protocol === "http:" || url.protocol === "https:";
    return isWeb && url.origin !== origin ? url.hostname : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Reports every click on a link to another origin as an `outbound` event.
 * One listener on the document, so links that arrive later (the notes'
 * infinite scroll) are covered too. The navigation is left alone: the tracker
 * sends with `keepalive`, which outlives the page.
 */
export const trackOutboundLinks = (): void => {
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    // The tracker already reports a link that names its own event.
    const anchor = event.target.closest<HTMLAnchorElement>("a[href]:not([data-umami-event])");
    const host = anchor === null ? undefined : outboundHost(anchor.href, location.origin);
    if (host !== undefined && host !== "") {
      window.umami?.track("outbound", { host });
    }
  });
};
