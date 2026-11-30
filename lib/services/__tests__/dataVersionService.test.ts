import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CURRENT_DATA_VERSION,
  resetStaleQuestionData,
} from "@/lib/services/dataVersionService";

/** 문제번호에 매여 비워져야 하는 키들. */
const SCOPED = [
  "quiz:stats",
  "quiz:wrongNotes",
  "quiz:favorites",
  "quiz:recentResults",
  "quiz:mockHistory",
  "quiz:savedSessionIds",
  "quiz:globalAggregate",
  "quiz:solved",
  "quiz:solved:seeded",
  "quiz:questionHistory",
];

/** 문제 내용과 무관해 보존돼야 하는 키들. */
const PRESERVED = [
  "quiz:groupCode",
  "quiz:assignment",
  "quiz:surveyDone",
  "quiz:surveyEnabled",
  "quiz:adminBranch",
  "quiz:adminSurvey",
];

function seedAll() {
  for (const key of [...SCOPED, ...PRESERVED]) {
    window.localStorage.setItem(key, JSON.stringify({ keep: key }));
  }
}

describe("dataVersionService", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("버전 기록이 없으면(=구 1000문항 세트) 문제번호 기반 키를 비운다", () => {
    seedAll();

    expect(resetStaleQuestionData()).toBe(true);

    for (const key of SCOPED) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
  });

  it("문제 내용과 무관한 키는 건드리지 않는다", () => {
    seedAll();

    resetStaleQuestionData();

    for (const key of PRESERVED) {
      expect(window.localStorage.getItem(key)).not.toBeNull();
    }
  });

  it("비운 뒤 현재 버전을 기록한다", () => {
    resetStaleQuestionData();

    expect(window.localStorage.getItem("quiz:dataVersion")).toBe(
      String(CURRENT_DATA_VERSION),
    );
  });

  it("이미 현재 버전이면 아무것도 지우지 않는다", () => {
    window.localStorage.setItem(
      "quiz:dataVersion",
      String(CURRENT_DATA_VERSION),
    );
    seedAll();

    expect(resetStaleQuestionData()).toBe(false);
    for (const key of SCOPED) {
      expect(window.localStorage.getItem(key)).not.toBeNull();
    }
  });

  it("두 번 호출해도 두 번째는 비우지 않는다(멱등)", () => {
    expect(resetStaleQuestionData()).toBe(true);
    seedAll();

    expect(resetStaleQuestionData()).toBe(false);
    expect(window.localStorage.getItem("quiz:stats")).not.toBeNull();
  });

  it("버전 값이 숫자가 아니면 구버전으로 보고 비운다", () => {
    window.localStorage.setItem("quiz:dataVersion", '"엉뚱한값"');
    seedAll();

    expect(resetStaleQuestionData()).toBe(true);
    expect(window.localStorage.getItem("quiz:stats")).toBeNull();
  });
});
