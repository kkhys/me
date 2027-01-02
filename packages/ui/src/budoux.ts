import type { HTMLProcessingParser as HTMLProcessingParserType } from "budoux";
import { HTMLProcessingParser, jaModel } from "budoux";
import { parseHTML } from "linkedom";

let cachedParser: HTMLProcessingParserType | null = null;

const { document } = parseHTML("<!doctype html><html lang='ja'></html>");

export const getBudouxParser = (): HTMLProcessingParserType => {
  if (!cachedParser) {
    const wbr = document.createElement("wbr");
    cachedParser = new HTMLProcessingParser(jaModel, {
      className: "budoux",
      separator: wbr,
    });
  }
  return cachedParser;
};

// `text-autospace` only spaces characters that sit next to each other, and a
// <wbr> between them breaks that adjacency: every phrase boundary BudouX puts
// between Japanese and Latin text would lose its gap. The character before
// such a <wbr> is wrapped instead, and `.budoux-autospace` in @kkhys/styles
// redraws the gap as trailing letter-spacing, which is where browsers put it
// and, unlike a margin, keeps a link underline whole.
const AUTOSPACE_CLASS = "budoux-autospace";
const TEXT_NODE = 3;

const IDEOGRAPH = /^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u30FC]$/u;
// Fullwidth forms are set solid, as the property does.
const ALPHANUMERIC = /^(?![\uFF00-\uFFEF])[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}\p{Nd}]$/u;
// Cheap pre-check for a <wbr> that touches anything but Japanese text (a
// letter, a digit, or a tag): most paragraphs fail it and skip the re-parse.
const MAY_NEED_GAP =
  /[^\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]<wbr>|<wbr>[^\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;

const needsGap = (before: string, after: string): boolean =>
  (IDEOGRAPH.test(before) && ALPHANUMERIC.test(after)) ||
  (ALPHANUMERIC.test(before) && IDEOGRAPH.test(after));

const collectTextAndBreaks = (node: Node, out: ChildNode[]): void => {
  for (const child of node.childNodes) {
    if (child.nodeName === "WBR") {
      out.push(child);
    } else if (child.nodeType !== TEXT_NODE) {
      collectTextAndBreaks(child, out);
    } else if (child.textContent !== null && child.textContent !== "") {
      out.push(child);
    }
  }
};

/**
 * Marks the character before each `<wbr>` that separates Japanese from Latin
 * text or digits, so CSS can restore the `text-autospace` gap the break
 * suppresses. Safe to run again on its own output.
 */
export const restoreAutospace = (root: Element): void => {
  const nodes: ChildNode[] = [];
  collectTextAndBreaks(root, nodes);

  for (const [index, node] of nodes.entries()) {
    const prev = nodes[index - 1];
    const next = nodes[index + 1];
    if (node.nodeName !== "WBR" || prev?.nodeType !== TEXT_NODE || next?.nodeType !== TEXT_NODE) {
      continue;
    }
    const text = prev.textContent ?? "";
    const before = /.$/su.exec(text)?.[0];
    const after = next.textContent?.match(/^./su)?.[0];
    const parent = prev.parentElement;
    if (before === undefined || after === undefined || !parent || !needsGap(before, after)) {
      continue;
    }
    if (parent.classList.contains(AUTOSPACE_CLASS)) {
      continue;
    }

    const gap = root.ownerDocument.createElement("span");
    gap.className = AUTOSPACE_CLASS;
    gap.textContent = before;
    prev.textContent = text.slice(0, -before.length);
    prev.after(gap);
  }
};

export const budouxProcess = (html: string): string => {
  const translated = getBudouxParser().translateHTMLString(html);
  if (!MAY_NEED_GAP.test(translated)) {
    return translated;
  }

  const { document: fragment } = parseHTML(
    `<!doctype html><html lang="ja"><body>${translated}</body></html>`,
  );
  restoreAutospace(fragment.body);
  return fragment.body.innerHTML;
};
