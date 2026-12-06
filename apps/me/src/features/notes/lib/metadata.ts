import { createMetadataFetcher } from "@kkhys/ui/link-metadata";
import { isNetworkEnabled } from "#/lib/api/metadata";
import { readLinkMetadata } from "./link-metadata-cache";

// Dev servers and CI builds get the placeholder card, like the blog's cards.
export const getMetadata = createMetadataFetcher({
  enabled: isNetworkEnabled,
  placeholder: {
    title: "Link",
    description: "External link",
    image: undefined,
    icon: undefined,
  },
  // Resolved ahead of the build and committed to notes-content, so a build
  // scrapes only the links added since the last refresh.
  preloaded: readLinkMetadata(),
});
