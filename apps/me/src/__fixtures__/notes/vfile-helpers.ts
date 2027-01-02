export const createVFile = (
  content: string,
  data: Record<string, unknown> = {},
): { value: string; data: Record<string, unknown> } => ({
  value: content,
  data,
});
