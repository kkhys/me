export type ScoreLevel = "hi" | "mid" | "lo";

export const scoreLevel = (score: number): ScoreLevel => {
  if (score >= 80) {
    return "hi";
  }
  return score >= 60 ? "mid" : "lo";
};
