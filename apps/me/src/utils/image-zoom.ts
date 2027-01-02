/* Geometry and source selection for the zoomed image view (the dialog wired
   in components/ui/image/image.astro). The one invariant: a source pixel never
   covers more than one device pixel, unless the inline image already does. */

import { DRAG_COMMIT } from "#/features/notes/utils/gallery";
import { clampIndex } from "#/features/things/utils/gallery";

export interface ZoomCandidate {
  url: string;
  /** Intrinsic width of the file in px. */
  width: number;
}

interface Size {
  width: number;
  height: number;
}

interface Box extends Size {
  left: number;
  top: number;
}

/** Gap kept between the zoomed image and the viewport edge, in CSS px. */
export const ZOOM_MARGIN = 16;

/** Parses a width-descriptor srcset into candidates sorted narrowest first. */
export const parseSrcset = (srcset: string): ZoomCandidate[] =>
  srcset
    .split(",")
    .flatMap((entry) => {
      const [url, descriptor] = entry.trim().split(/\s+/u);
      const width = Number(/^(?<width>\d+)w$/u.exec(descriptor ?? "")?.groups?.width);
      return url !== undefined && url !== "" && width > 0 ? [{ url, width }] : [];
    })
    .toSorted((a, b) => a.width - b.width);

/**
 * Size of the zoomed image in CSS px: as large as the viewport allows, but
 * never past the point where the source runs out of pixels (`natural / dpr`).
 * An image the page already shows larger than that keeps its inline size, so
 * zooming never shrinks it.
 *
 * @param natural Width of the largest available file; `Infinity` for vectors.
 */
export const zoomedSize = ({
  thumb,
  natural,
  viewport,
  dpr,
}: {
  thumb: Size;
  natural: number;
  viewport: Size;
  dpr: number;
}): Size => {
  const ratio = thumb.width / thumb.height;
  const fit = Math.min(
    viewport.width - ZOOM_MARGIN * 2,
    (viewport.height - ZOOM_MARGIN * 2) * ratio,
  );
  const width = Math.max(0, Math.min(fit, Math.max(thumb.width, natural / dpr)));
  return { width, height: width / ratio };
};

const PIXEL_SLACK = 0.5;

/**
 * The narrowest candidate that covers `devicePixels`, else the widest one.
 * Chosen here rather than through `srcset`/`sizes` because browsers may pick
 * a candidate slightly below the display density and upscale it.
 */
export const pickCandidate = (
  candidates: ZoomCandidate[],
  devicePixels: number,
): ZoomCandidate | undefined =>
  // Half a pixel of slack absorbs the float error of `natural / dpr * dpr`.
  candidates.find(({ width }) => width >= devicePixels - PIXEL_SLACK) ?? candidates.at(-1);

/**
 * Height kept clear under a grouped image for the bar that steps through the
 * group, in CSS px. The same is kept above, so the image stays centred.
 */
export const ZOOM_BAR_SPACE = 56;

/** Share of the stage's width a neighbouring image shows at each edge. */
const PEEK_RATIO = 0.05;

/**
 * Gap between two zoomed images of a group, in CSS px: wide enough that a
 * neighbour of the widest image (`span`) only peeks in at the stage's edge.
 * A stage the image fills has no room for that, and the neighbour stays out
 * of sight behind the minimum gap.
 */
export const slideGap = (stageWidth: number, span: number): number =>
  Math.max(ZOOM_MARGIN, (stageWidth - span) / 2 - stageWidth * PEEK_RATIO);

/**
 * The slide a mouse drag of a group comes to rest on. `nearest` is the slide
 * closest to the centre at the release; the neighbours only peek in, so that
 * is still the slide the drag started `from` until the strip has travelled
 * half a stage. A drag past DRAG_COMMIT therefore steps to the neighbour it
 * pulled in: `travel` is the pointer's, so a negative one goes forward.
 */
export const dragTarget = ({
  from,
  nearest,
  travel,
  count,
}: {
  from: number;
  nearest: number;
  travel: number;
  count: number;
}): number =>
  nearest !== from || Math.abs(travel) < DRAG_COMMIT
    ? nearest
    : clampIndex(from - Math.sign(travel), count);

/** Transform that lays a `size` box centred in `stage` over `thumb` (FLIP). */
export const flipTransform = (
  thumb: Box,
  size: Size,
  stage: Box,
): { x: number; y: number; scale: number } => ({
  x: thumb.left + thumb.width / 2 - (stage.left + stage.width / 2),
  y: thumb.top + thumb.height / 2 - (stage.top + stage.height / 2),
  scale: size.width > 0 ? thumb.width / size.width : 1,
});
