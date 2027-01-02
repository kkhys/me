const stripCdata = (text: string): string =>
  text.replace(/^<!\[CDATA\[(?<text>[\s\S]*?)\]\]>$/u, "$<text>");

const XML_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" } as const;
const MAX_CODE_POINT = 0x10_ff_ff;

// One pass over the text: sequential replaceAll calls would turn `&amp;lt;`
// into `<` by decoding the `&` first and then the `&lt;` it produced.
// Character references too: feeds write an apostrophe as `&#39;` as often
// as `&apos;`.
const decodeEntities = (text: string): string =>
  text.replaceAll(
    /&(?:(?<name>amp|lt|gt|quot|apos)|#(?<decimal>\d+)|#[xX](?<hex>[\da-fA-F]+));/gu,
    // The pattern leaves exactly one of name, decimal and hex set.
    (
      reference: string,
      name: keyof typeof XML_ENTITIES | undefined,
      decimal: string | undefined,
      hex: string,
    ) => {
      if (name) {
        return XML_ENTITIES[name];
      }
      const code = decimal === undefined ? Number.parseInt(hex, 16) : Number(decimal);
      // A number that is no character stays as it was written.
      return code <= MAX_CODE_POINT ? String.fromCodePoint(code) : reference;
    },
  );

export const extractTag = (xml: string, tag: string): string | undefined => {
  const match = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "u").exec(xml);
  if (match?.[1] === undefined) {
    return undefined;
  }
  const text = decodeEntities(stripCdata(match[1].trim()));
  return text === "" ? undefined : text;
};
