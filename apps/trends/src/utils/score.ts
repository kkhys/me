export type ScoreLevel = "hi" | "mid" | "lo";

const HI_MIN_SCORE = 80;
const MID_MIN_SCORE = 60;

export const scoreLevel = (score: number): ScoreLevel => {
  if (score >= HI_MIN_SCORE) {
    return "hi";
  }
  return score >= MID_MIN_SCORE ? "mid" : "lo";
};
