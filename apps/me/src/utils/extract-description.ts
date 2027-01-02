import { defaultLocale } from "#/config/i18n";
import type { Locale } from "#/config/i18n";

// English takes more characters to say as much.
const maxLengths = { ja: 120, en: 160 } as const satisfies Record<Locale, number>;

// A full stop ends a sentence only before a space: "Next.js" has one too.
const sentenceEnds = {
  ja: /[。、！？!?]/gu,
  en: /[.!?](?=\s)/gu,
} as const satisfies Record<Locale, RegExp>;

/**
 * Extracts a plain-text description from an MDX body string.
 * Strips Markdown/MDX syntax and truncates at a punctuation boundary.
 */
export const extractDescription = (
  body: string,
  locale: Locale = defaultLocale,
  maxLength: number = maxLengths[locale],
): string => {
  if (!body.trim()) {
    return "";
  }

  let text = body;

  // Remove import statements
  text = text.replaceAll(/^import\s+.*$/gmu, "");

  // Remove fenced code blocks
  text = text.replaceAll(/```[\s\S]*?```/gu, "");

  // Remove alert blockquotes (> [!NOTE] etc. and their `>` continuation lines).
  // Each repetition consumes exactly one line, so the match is unambiguous and
  // cannot backtrack exponentially; a blank line ends the alert, as in Markdown.
  text = text.replaceAll(/^> \[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\].*(?:\n>.*)*$/gmu, "");

  // Remove blockquote markers
  text = text.replaceAll(/^>\s?/gmu, "");

  // Remove headings
  text = text.replaceAll(/^#{1,6}\s+.*$/gmu, "");

  // Remove images
  text = text.replaceAll(/!\[.*?\]\(.*?\)/gu, "");

  // Convert links to text only
  text = text.replaceAll(/\[(?<text>[^\]]*)\]\(.*?\)/gu, "$<text>");

  // Remove inline code
  text = text.replaceAll(/`[^`]+`/gu, "");

  // Remove bold/italic markers
  text = text.replaceAll(/\*{1,3}(?<text>.*?)\*{1,3}/gu, "$<text>");
  text = text.replaceAll(/_{1,3}(?<text>.*?)_{1,3}/gu, "$<text>");

  // Remove horizontal rules
  text = text.replaceAll(/^[-*_]{3,}$/gmu, "");

  // Remove HTML tags. A single pass already strips every `<…>` pair, but
  // CodeQL (js/incomplete-multi-character-sanitization) only accepts a
  // replace that runs to a fixpoint, so loop rather than suppress the alert.
  let previous = "";
  while (text !== previous) {
    previous = text;
    text = text.replaceAll(/<[^>]+>/gu, "");
  }

  // Remove footnote references
  text = text.replaceAll(/\[\^[^\]]*\]/gu, "");

  // Normalize whitespace and join
  text = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(" ")
    .replaceAll(/\s+/gu, " ")
    .trim();

  if (text.length <= maxLength) {
    return text;
  }

  // Truncate at a punctuation boundary within the latter half
  const searchStart = Math.floor(maxLength / 2);
  const candidate = text.slice(0, maxLength);
  const lastIndex = [...candidate.matchAll(sentenceEnds[locale])]
    .map(({ index }) => index)
    .findLast((index) => index >= searchStart);

  if (lastIndex !== undefined) {
    return text.slice(0, lastIndex + 1);
  }

  // Japanese has no word boundary to look for.
  const lastSpace = locale === "en" ? candidate.lastIndexOf(" ") : -1;

  return lastSpace >= searchStart ? `${candidate.slice(0, lastSpace)}…` : candidate;
};
