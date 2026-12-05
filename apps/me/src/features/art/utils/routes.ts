import { padNumber } from "#/features/art/utils/sheet-number";

export const ART_PATH = "/art";

export const workPath = (slug: string): string => `${ART_PATH}/works/${slug}`;

export const fashionPath = (series: string, number: number): string =>
  `${ART_PATH}/fashion/${series}/${padNumber(number)}`;

// view-transition-name values must be CSS identifiers; the prefix keeps a
// slug that starts with a digit valid.
export const workTransitionName = (slug: string): string => `work-${slug}`;

export const fashionTransitionName = (series: string, number: number): string =>
  `fashion-${series}-${padNumber(number)}`;

/**
 * The index, scrolled to a piece's thumbnail. The grid item's id is the
 * transition name, so the way back from a detail page lands where the image
 * morphs to.
 */
export const thumbnailPath = (transitionName: string): string => `${ART_PATH}#${transitionName}`;
