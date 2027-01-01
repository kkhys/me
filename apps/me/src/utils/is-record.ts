/** Whether a value of unknown shape, such as parsed JSON, can be read by key. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
