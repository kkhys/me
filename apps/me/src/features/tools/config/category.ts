type ToolCategory = Record<"slug" | "label", string>;

export const toolCategories = [
  { slug: "app", label: "Apps" },
  { slug: "agent", label: "Agents" },
  { slug: "cli", label: "Command Line" },
  { slug: "environment", label: "Environment" },
] as const satisfies ToolCategory[];

export const toolCategorySlugs = toolCategories.map(({ slug }) => slug);
