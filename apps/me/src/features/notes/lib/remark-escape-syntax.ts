import type { Root } from "mdast";
import type { Plugin, Processor } from "unified";

/**
 * Plugin to escape Markdown syntax with backslash escaping
 *
 * @description
 * Adds backslashes before Markdown syntax symbols before parsing.
 * Since remark doesn't recognize them as syntax, they are displayed as plain text.
 *
 * **Syntax that can be escaped**:
 * - Headings (#, ##, ...)
 * - Lists (-, *, +, 1.)
 * - Inline code (`)
 * - Code blocks (```)
 * - Blockquotes (>)
 * - Horizontal rules (---, ***, ___)
 *
 * **Syntax that cannot be escaped** (due to remark interpreting backslashes multiple times):
 * - Bold (**, __)
 * - Italic (*, _)
 * - Strikethrough (~~) - Not supported by default remark
 *
 * **Links**: Not escaped (intentionally left enabled)
 *
 * @returns unified transformation plugin
 * @example
 * ```typescript
 * import { remark } from 'remark';
 * import remarkEscapeSyntax from './remark-escape-syntax';
 *
 * const result = await remark()
 *   .use(remarkEscapeSyntax)
 *   .process('# Heading');
 * // Output: \# Heading
 * ```
 */
export const remarkEscapeSyntax: Plugin<[], Root> = function remarkEscapeSyntax(this: Processor) {
  // remark() registers remark-parse before user plugins, so the parser
  // function is always set by the time this plugin runs (unified 11 has no
  // Parser classes anymore).
  const originalParse = this.parser;
  if (!originalParse) {
    throw new Error("remark-escape-syntax requires remark-parse to be registered first");
  }

  this.parser = (doc: string, file) => {
    let text = doc;

    // 1. Protect code blocks (temporarily save before inline code processing)
    const codeBlocks: string[] = [];
    text = text.replaceAll(/```[\s\S]*?```/gmu, (match) => {
      codeBlocks.push(match);
      return `___CODEBLOCK_${codeBlocks.length - 1}___`;
    });

    // 2. Escape inline code
    text = text.replaceAll(/`(?<code>[^`]+)`/gu, "\\`$<code>\\`");

    // 3. Restore code blocks (convert ``` to \```)
    text = text.replaceAll(/___CODEBLOCK_(?<index>\d+)___/gu, (placeholder, index) => {
      const codeBlock = codeBlocks[Math.trunc(Number(index))];
      if (codeBlock === undefined) {
        throw new Error(`No code block was saved for ${placeholder}`);
      }
      return codeBlock.replaceAll("```", "\\```");
    });

    // 4. Escape headings
    text = text.replaceAll(/^(?<hashes>#{1,6})\s/gmu, String.raw`\$<hashes> `);

    // 5. Escape blockquotes
    text = text.replaceAll(/^(?<indent>\s*)>\s/gmu, String.raw`$<indent>\> `);

    // 6. Escape horizontal rules (before list markers)
    text = text.replaceAll(
      /^(?<indent>\s*)(?<marker>[-*_])\k<marker>{2,}\s*$/gmu,
      String.raw`$<indent>\$<marker>$<marker>$<marker>`,
    );

    // 7. Escape unordered lists
    text = text.replaceAll(
      /^(?<indent>\s*)(?<marker>[*\-+])\s/gmu,
      String.raw`$<indent>\$<marker> `,
    );

    // 8. Escape ordered lists
    text = text.replaceAll(
      /^(?<indent>\s*)(?<number>\d+)\.\s/gmu,
      String.raw`$<indent>$<number>\. `,
    );

    // Note: Bold (**, __), italic (*, _), and strikethrough (~~) cannot be escaped
    // because remark interprets backslashes multiple times

    // Parse with escaped text
    return originalParse.call(this, text, file);
  };
};
