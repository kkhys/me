declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string | number>) => void };
  }
}

/**
 * Sends `related-view` once, when the related posts first enter the viewport:
 * the denominator for the click rate of the `related-post` event. Without the
 * tracker (dev server, a blocked script) nothing is sent.
 */
export const trackRelatedView = (
  target: Element | null = document.querySelector(".related-posts"),
): void => {
  if (!target) {
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) {
      return;
    }
    observer.unobserve(target);
    window.umami?.track("related-view");
  });

  observer.observe(target);
};
