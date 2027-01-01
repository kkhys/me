type ThingCategory = Record<"slug" | "label", string>;
export type ThingCategorySlug = (typeof thingCategories)[number]["slug"];

export const thingCategories = [
  { slug: "device", label: "デバイス" },
  { slug: "desk", label: "デスク" },
  { slug: "camera", label: "カメラ" },
  { slug: "living", label: "暮らし" },
  { slug: "kitchen", label: "キッチン" },
  { slug: "training", label: "トレーニング" },
  { slug: "wear", label: "身につけるもの" },
] as const satisfies ThingCategory[];

// Head first: map() alone erases the tuple shape z.enum needs to keep the
// literal types.
const [firstCategory, ...otherCategories] = thingCategories;
export const thingCategorySlugs: [ThingCategorySlug, ...ThingCategorySlug[]] = [
  firstCategory.slug,
  ...otherCategories.map(({ slug }) => slug),
];
