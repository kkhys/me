import { describe, expect, it } from "vite-plus/test";

import { classifyQuestion, searchTerms } from "#/features/ask/utils/question";

describe("searchTerms", () => {
  it("keeps the topic words of a question and drops its grammar and phrasing", () => {
    expect(searchTerms("Rust の最近の動きは？")).toStrictEqual(["rust"]);
    expect(searchTerms("Claude Code の新機能は？")).toStrictEqual(["claude", "code", "機能"]);
    expect(searchTerms("セキュリティ関連で増えている話題")).toStrictEqual(["セキュリティ"]);
    expect(searchTerms("Kimi K3.1 Pro について")).toStrictEqual(["kimi", "k3.1", "pro"]);
  });

  it("is empty for a question that is all phrasing", () => {
    expect(searchTerms("この一週間のまとめ")).toStrictEqual([]);
    expect(searchTerms("増えている話題は？")).toStrictEqual([]);
    expect(searchTerms("最もスコアが高かった記事は？")).toStrictEqual([]);
    expect(searchTerms("月ごとの傾向を教えて")).toStrictEqual([]);
  });

  it("folds full-width forms, lower-cases Latin and keeps each term once", () => {
    expect(searchTerms("Ｒｕｓｔ と rust")).toStrictEqual(["rust"]);
  });
});

describe("classifyQuestion", () => {
  it("flags a question about change over time", () => {
    expect(classifyQuestion("この 30 日間の傾向")).toStrictEqual({
      terms: [],
      trend: true,
      timeline: false,
    });
    expect(classifyQuestion("増えている話題は？").trend).toBe(true);
    expect(classifyQuestion("AI エージェントの話題は減った？").trend).toBe(true);
  });

  it("flags a question about the order of events", () => {
    expect(classifyQuestion("Rust の動きを時系列で")).toStrictEqual({
      terms: ["rust"],
      trend: false,
      timeline: true,
    });
    expect(classifyQuestion("Kimi の経緯は？").timeline).toBe(true);
  });

  it("leaves a plain summary or topic question unflagged", () => {
    expect(classifyQuestion("この 7 日間のまとめ")).toStrictEqual({
      terms: [],
      trend: false,
      timeline: false,
    });
    expect(classifyQuestion("Rust の話題は？")).toStrictEqual({
      terms: ["rust"],
      trend: false,
      timeline: false,
    });
  });
});
