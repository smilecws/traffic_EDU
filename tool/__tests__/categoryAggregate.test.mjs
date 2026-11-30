import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CATEGORY_MIN_ATTEMPTS,
  buildCategoryMap,
  buildCategoryStats,
  resolveCategoryMinAttempts,
} from "../categoryAggregate.mjs";

const SIGNAL = "신호/교차로";
const LANE = "차로/통행방법";

/** Map<id, n> 축약 생성기. */
const m = (obj) => new Map(Object.entries(obj));

describe("buildCategoryMap", () => {
  it("question_number를 문자열 id로 바꿔 매핑한다", () => {
    const map = buildCategoryMap([
      { question_number: 1, category: SIGNAL },
      { question_number: 1136, category: LANE },
    ]);

    expect(map.get("1")).toBe(SIGNAL);
    expect(map.get("1136")).toBe(LANE);
  });

  it("배열이 아니면 null", () => {
    expect(buildCategoryMap({ nope: true })).toBeNull();
    expect(buildCategoryMap(null)).toBeNull();
  });

  it("쓸 항목이 하나도 없으면 null", () => {
    expect(buildCategoryMap([{ question_number: 1 }])).toBeNull();
  });

  it("번호나 분야가 깨진 항목은 버린다", () => {
    const map = buildCategoryMap([
      { question_number: 1, category: SIGNAL },
      { question_number: "2", category: LANE },
      { question_number: 3, category: "" },
      { question_number: 4, category: 42 },
      null,
    ]);

    expect([...map.keys()]).toEqual(["1"]);
  });
});

describe("buildCategoryStats", () => {
  const categoryMap = m({ "1": SIGNAL, "2": SIGNAL, "3": LANE });

  it("분야별로 시도와 오답을 합산한다", () => {
    const rows = buildCategoryStats(
      m({ "1": 4, "2": 6 }),
      m({ "1": 1, "2": 2 }),
      categoryMap,
    );

    expect(rows).toEqual([
      { category: SIGNAL, attempts: 10, wrong: 3, wrongRate: 0.3 },
    ]);
  });

  it("오답률 내림차순으로 정렬한다", () => {
    const rows = buildCategoryStats(
      m({ "1": 10, "3": 10 }),
      m({ "1": 2, "3": 8 }),
      categoryMap,
    );

    expect(rows.map((r) => r.category)).toEqual([LANE, SIGNAL]);
  });

  it("응답이 기준 미만인 분야는 제외한다", () => {
    const rows = buildCategoryStats(
      m({ "1": 2, "3": 10 }),
      m({ "1": 2, "3": 1 }),
      categoryMap,
    );

    // 신호는 2회뿐 — 100%여도 올리지 않는다.
    expect(rows.map((r) => r.category)).toEqual([LANE]);
  });

  it("기준을 낮추면 적게 푼 분야도 올라온다", () => {
    const rows = buildCategoryStats(m({ "1": 1 }), m({ "1": 1 }), categoryMap, 1);

    expect(rows).toEqual([
      { category: SIGNAL, attempts: 1, wrong: 1, wrongRate: 1 },
    ]);
  });

  it("오답 기록이 없는 문제는 오답 0으로 센다", () => {
    const rows = buildCategoryStats(m({ "1": 5 }), new Map(), categoryMap);

    expect(rows[0]).toMatchObject({ wrong: 0, wrongRate: 0 });
  });

  it("문제 데이터에 없는 번호는 무시한다 — 세트 교체 직후에 생긴다", () => {
    const rows = buildCategoryStats(
      m({ "9999": 50, "3": 10 }),
      m({ "9999": 50, "3": 1 }),
      categoryMap,
    );

    expect(rows.map((r) => r.category)).toEqual([LANE]);
  });

  it("오답률이 같으면 응답 많은 분야를 먼저 — 표본이 큰 쪽이 믿을 만하다", () => {
    const rows = buildCategoryStats(
      m({ "1": 4, "3": 20 }),
      m({ "1": 2, "3": 10 }),
      categoryMap,
    );

    expect(rows.map((r) => r.category)).toEqual([LANE, SIGNAL]);
  });

  it("아무 분야도 기준을 넘지 못하면 빈 배열", () => {
    const rows = buildCategoryStats(m({ "1": 1 }), m({ "1": 1 }), categoryMap);

    expect(rows).toEqual([]);
  });
});

describe("실제 문제 데이터와의 결합", () => {
  const questions = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../public/data/questions_kor.json"),
      "utf8",
    ),
  );

  it("모든 문항이 분야 맵에 들어간다", () => {
    const map = buildCategoryMap(questions);

    expect(map.size).toBe(questions.length);
  });

  it("앱이 쓰는 questionId 형태(String(question_number))로 조인된다", () => {
    const map = buildCategoryMap(questions);
    const first = questions[0];

    expect(map.get(String(first.question_number))).toBe(first.category);
  });

  it("기본 기준은 내 통계의 약한 분야와 같은 3이다", () => {
    expect(CATEGORY_MIN_ATTEMPTS).toBe(3);
  });
});

describe("resolveCategoryMinAttempts", () => {
  it("값이 없으면 기본값", () => {
    expect(resolveCategoryMinAttempts(undefined)).toBe(CATEGORY_MIN_ATTEMPTS);
    expect(resolveCategoryMinAttempts(null)).toBe(CATEGORY_MIN_ATTEMPTS);
    expect(resolveCategoryMinAttempts("")).toBe(CATEGORY_MIN_ATTEMPTS);
  });

  it("정수 문자열을 숫자로 받는다", () => {
    expect(resolveCategoryMinAttempts("1")).toBe(1);
    expect(resolveCategoryMinAttempts("10")).toBe(10);
  });

  it("0이나 음수는 기본값 — 분모가 0인 분야가 들어오면 안 된다", () => {
    expect(resolveCategoryMinAttempts("0")).toBe(CATEGORY_MIN_ATTEMPTS);
    expect(resolveCategoryMinAttempts("-3")).toBe(CATEGORY_MIN_ATTEMPTS);
  });

  it("숫자가 아니거나 소수면 기본값", () => {
    expect(resolveCategoryMinAttempts("많이")).toBe(CATEGORY_MIN_ATTEMPTS);
    expect(resolveCategoryMinAttempts("2.5")).toBe(CATEGORY_MIN_ATTEMPTS);
  });
});
