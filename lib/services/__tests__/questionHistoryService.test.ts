import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getQuestionHistory,
  recordQuestionAttempt,
} from "@/lib/services/questionHistoryService";

const KEY = "quiz:questionHistory";

describe("questionHistoryService", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it("기록이 없으면 빈 객체", () => {
    expect(getQuestionHistory()).toEqual({});
  });

  it("첫 시도를 attempts 1로 누적한다", () => {
    recordQuestionAttempt("q1", true);

    expect(getQuestionHistory()).toEqual({ q1: { attempts: 1, correct: 1 } });
  });

  it("오답은 attempts만 올린다", () => {
    recordQuestionAttempt("q1", false);

    expect(getQuestionHistory()).toEqual({ q1: { attempts: 1, correct: 0 } });
  });

  it("같은 문제를 다시 풀면 시도가 쌓인다 — 두 번째에 맞히면 반영된다", () => {
    recordQuestionAttempt("q1", false);
    recordQuestionAttempt("q1", true);

    expect(getQuestionHistory().q1).toEqual({ attempts: 2, correct: 1 });
  });

  it("문제별로 따로 센다", () => {
    recordQuestionAttempt("q1", true);
    recordQuestionAttempt("q2", false);

    expect(getQuestionHistory()).toEqual({
      q1: { attempts: 1, correct: 1 },
      q2: { attempts: 1, correct: 0 },
    });
  });

  describe("깨진 저장값 방어", () => {
    it("객체가 아니면 빈 객체", () => {
      window.localStorage.setItem(KEY, JSON.stringify([1, 2, 3]));

      expect(getQuestionHistory()).toEqual({});
    });

    it("숫자가 아닌 항목은 버린다", () => {
      window.localStorage.setItem(
        KEY,
        JSON.stringify({
          ok: { attempts: 2, correct: 1 },
          bad: { attempts: "2", correct: 1 },
          worse: null,
        }),
      );

      expect(getQuestionHistory()).toEqual({ ok: { attempts: 2, correct: 1 } });
    });

    it("정답 수가 시도보다 많으면 시도 수로 눌러 둔다", () => {
      window.localStorage.setItem(
        KEY,
        JSON.stringify({ q1: { attempts: 2, correct: 9 } }),
      );

      expect(getQuestionHistory().q1).toEqual({ attempts: 2, correct: 2 });
    });

    it("음수 정답 수는 0으로 본다", () => {
      window.localStorage.setItem(
        KEY,
        JSON.stringify({ q1: { attempts: 2, correct: -5 } }),
      );

      expect(getQuestionHistory().q1).toEqual({ attempts: 2, correct: 0 });
    });

    it("시도가 0 이하인 항목은 버린다", () => {
      window.localStorage.setItem(
        KEY,
        JSON.stringify({ q1: { attempts: 0, correct: 0 } }),
      );

      expect(getQuestionHistory()).toEqual({});
    });
  });
});
