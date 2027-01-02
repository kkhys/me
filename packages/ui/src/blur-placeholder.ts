import sharp from "sharp";

const WIDTH = 20;

const cache = new Map<string, Promise<string>>();

const render = async (source: string | Uint8Array): Promise<string> => {
  // rotate() applies the EXIF orientation, as Astro's sharp service does;
  // without it a portrait photo's placeholder comes out sideways.
  const bytes = await sharp(source, { failOn: "none" })
    .rotate()
    .resize({ width: WIDTH })
    .webp()
    .toBuffer();
  return `data:image/webp;base64,${bytes.toString("base64")}`;
};

/**
 * The 20px blur-up placeholder as a data URI. Inlined so it paints with the
 * first frame: a placeholder behind a URL is one more request, and until it
 * lands the reserved box is empty (a black image, in dark mode).
 *
 * Only the first frame of an animated source is used.
 *
 * @param source A file path (cached for the build) or the image's bytes.
 * @throws when sharp cannot read or decode the source.
 */
export const blurDataUri = (source: string | Uint8Array): Promise<string> => {
  if (typeof source !== "string") {
    return render(source);
  }

  let placeholder = cache.get(source);
  if (!placeholder) {
    placeholder = render(source);
    cache.set(source, placeholder);
  }
  return placeholder;
};

/**
 * Where an image imported through Astro lives on disk. Astro keeps it on
 * `fsPath`, non-enumerable and outside `ImageMetadata` ("private for now"),
 * so a remote URL or a future Astro without it yields undefined and the
 * caller keeps its URL placeholder.
 */
export const sourcePath = (image: unknown): string | undefined => {
  if (image === null || (typeof image !== "object" && typeof image !== "function")) {
    return undefined;
  }
  const { fsPath } = image as { fsPath?: unknown };
  return typeof fsPath === "string" ? fsPath : undefined;
};
