import { describe, expect, it } from "vitest";
import type { Question, QuestionHistory } from "@/lib/types";
import {
  buildCategoryStats,
  weakCategories,
} from "@/lib/utils/categoryStats";

function q(id: string, category: string): Question {
  return {
    id,
    number: Number(id.replace(/\D/g, "")) || 0,
    category,
    question: `q-${id}`,
    choices: [
      { id: 1, text: "가" },
      { id: 2, text: "나" },
    ],
    answerIds: [1],
    explanation: "",
  };
}

const SIGNAL = "신호/교차로";
const LANE = "차로/통행방법";

describe("buildCategoryStats", () => {
  it("13분야를 모두 돌려준다 — 한 문제도 없어도 빠지지 않는다", () => {
    const stats = buildCategoryStats([], {});

    expect(stats).toHaveLength(13);
    expect(stats.every((s) => s.total === 0)).toBe(true);
  });

  it("분야별 전체 문항 수를 센다", () => {
    const stats = buildCategoryStats(
      [q("1", SIGNAL), q("2", SIGNAL), q("3", LANE)],
      {},
    );

    expect(stats.find((s) => s.category === SIGNAL)?.total).toBe(2);
    expect(stats.find((s) => s.category === LANE)?.total).toBe(1);
  });

  it("푼 문항 수와 시도/정답을 누적한다", () => {
    const history: QuestionHistory = {
      "1": { attempts: 3, correct: 1 },
      "2": { attempts: 1, correct: 1 },
    };
    const stats = buildCategoryStats(
      [q("1", SIGNAL), q("2", SIGNAL), q("3", SIGNAL)],
      history,
    );
    const signal = stats.find((s) => s.category === SIGNAL);

    expect(signal).toMatchObject({
      total: 3,
      solved: 2,
      attempts: 4,
      correct: 2,
    });
    expect(signal?.accuracy).toBeCloseTo(0.5);
  });

  it("시도가 없으면 accuracy는 null — 0%와 구별한다", () => {
    const stats = buildCategoryStats([q("1", SIGNAL)], {});

    expect(stats.find((s) => s.category === SIGNAL)?.accuracy).toBeNull();
  });

  it("이력에만 있고 문제 데이터에 없는 id는 무시한다", () => {
    const stats = buildCategoryStats([q("1", SIGNAL)], {
      "999": { attempts: 5, correct: 0 },
    });

    expect(stats.find((s) => s.category === SIGNAL)?.attempts).toBe(0);
  });

  it("목록에 없는 분야가 데이터에 있으면 줄을 더해 준다", () => {
    const stats = buildCategoryStats([q("1", "새로운분야")], {});
    const extra = stats.find((s) => s.category === "새로운분야");

    expect(stats).toHaveLength(14);
    expect(extra).toMatchObject({ label: "새로운분야", total: 1 });
  });
});

describe("weakCategories", () => {
  const questions = [
    ...Array.from({ length: 5 }, (_, i) => q(`${i + 1}`, SIGNAL)),
    ...Array.from({ length: 5 }, (_, i) => q(`${i + 11}`, LANE)),
  ];

  it("정답률 낮은 순으로 돌려준다", () => {
    // 신호 1/4(25%), 차로 3/4(75%)
    const history: QuestionHistory = {
      "1": { attempts: 4, correct: 1 },
      "11": { attempts: 4, correct: 3 },
    };
    const weak = weakCategories(buildCategoryStats(questions, history));

    expect(weak.map((s) => s.category)).toEqual([SIGNAL, LANE]);
  });

  it("시도가 기준(기본 3)보다 적은 분야는 제외한다", () => {
    // 신호는 2번만 시도해 0% — 표본이 적어 약점으로 올리지 않는다.
    const history: QuestionHistory = {
      "1": { attempts: 2, correct: 0 },
      "11": { attempts: 4, correct: 3 },
    };
    const weak = weakCategories(buildCategoryStats(questions, history));

    expect(weak.map((s) => s.category)).toEqual([LANE]);
  });

  it("아직 풀지 않은 분야는 약점이 아니다", () => {
    const weak = weakCategories(buildCategoryStats(questions, {}));

    expect(weak).toEqual([]);
  });

  it("정답률이 같으면 많이 푼 분야를 먼저 — 표본이 큰 쪽이 믿을 만하다", () => {
    const history: QuestionHistory = {
      "1": { attempts: 4, correct: 2 },
      "11": { attempts: 10, correct: 5 },
    };
    const weak = weakCategories(buildCategoryStats(questions, history));

    expect(weak.map((s) => s.category)).toEqual([LANE, SIGNAL]);
  });

  it("minAttempts를 낮추면 적게 푼 분야도 올라온다", () => {
    const history: QuestionHistory = { "1": { attempts: 1, correct: 0 } };
    const weak = weakCategories(buildCategoryStats(questions, history), 1);

    expect(weak.map((s) => s.category)).toEqual([SIGNAL]);
  });
});
