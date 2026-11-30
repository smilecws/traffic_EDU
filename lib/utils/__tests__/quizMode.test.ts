import { describe, expect, it } from "vitest";
import type { QuizMode } from "@/lib/types";
import { defersFeedback } from "@/lib/utils/quizMode";

describe("defersFeedback", () => {
  it("모의고사는 채점을 미룬다", () => {
    expect(defersFeedback("mock")).toBe(true);
  });

  it("지정 출제도 채점을 미룬다 — 교수자가 낸 평가 문제다", () => {
    expect(defersFeedback("assigned")).toBe(true);
  });

  it("문제 풀기·순서대로·오답·즐겨찾기는 문제마다 바로 채점한다", () => {
    const immediate: QuizMode[] = [
      "random",
      "sequential",
      "wrong",
      "favorite",
    ];

    for (const mode of immediate) {
      expect(defersFeedback(mode)).toBe(false);
    }
  });

  it("모드를 모르면(과거 결과 등) 바로 채점하는 쪽으로 본다", () => {
    expect(defersFeedback(undefined)).toBe(false);
  });

  it("모든 모드를 빠짐없이 분류한다", () => {
    const all: QuizMode[] = [
      "random",
      "wrong",
      "favorite",
      "mock",
      "sequential",
      "assigned",
    ];
    const deferred = all.filter(defersFeedback);

    // 지금 미루는 모드는 둘뿐이다. 늘거나 줄면 이 테스트가 먼저 알려 준다.
    expect(deferred).toEqual(["mock", "assigned"]);
  });
});
