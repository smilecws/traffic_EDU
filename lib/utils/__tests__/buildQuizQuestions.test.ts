import { describe, it, expect } from "vitest";
import { buildQuizQuestions } from "@/lib/utils/buildQuizQuestions";
import type { Question } from "@/lib/types";

function makeQuestion(id: string): Question {
  return {
    id,
    number: Number(id.replace(/\D/g, "")) || 0,
    question: `q-${id}`,
    choices: [
      { id: 0, text: "a" },
      { id: 1, text: "b" },
    ],
    answerIds: [0],
    explanation: "",
    category: "차로/통행방법",
  };
}

const all: Question[] = Array.from({ length: 50 }, (_, i) =>
  makeQuestion(`q${i}`),
);

describe("buildQuizQuestions", () => {
  describe("wrong 모드", () => {
    it("지정 id만, 순서를 보존해 반환한다", () => {
      const wrongIds = ["q5", "q1", "q9"];
      const result = buildQuizQuestions("wrong", {
        all,
        wrongIds,
        favoriteIds: [],
      });
      expect(result.map((q) => q.id)).toEqual(["q5", "q1", "q9"]);
    });

    it("존재하지 않는 id는 무시한다", () => {
      const result = buildQuizQuestions("wrong", {
        all,
        wrongIds: ["q5", "nope", "q1"],
        favoriteIds: [],
      });
      expect(result.map((q) => q.id)).toEqual(["q5", "q1"]);
    });

    it("결과가 비면 빈 배열을 반환한다", () => {
      const result = buildQuizQuestions("wrong", {
        all,
        wrongIds: ["nope"],
        favoriteIds: [],
      });
      expect(result).toEqual([]);
    });

    /**
     * 통계의 "약한 분야 → 틀린 문제 N개 다시 풀기"가 쓰는 경로.
     *
     * 예전에는 이 자리가 random 모드였다. random은 **안 푼 문제를 먼저** 고르는데
     * 오답은 이미 푼 문제라, "다시 풀기"를 눌러도 틀린 문제가 구조적으로 한 개도
     * 나오지 않았다. 그래서 wrong 모드가 분야를 받도록 했다.
     */
    describe("분야 지정", () => {
      const mixed: Question[] = [
        { ...makeQuestion("q1"), category: "면허/행정처분/처벌" },
        { ...makeQuestion("q2"), category: "차로/통행방법" },
        { ...makeQuestion("q3"), category: "면허/행정처분/처벌" },
      ];

      it("그 분야의 오답만 남긴다", () => {
        const result = buildQuizQuestions(
          "wrong",
          { all: mixed, wrongIds: ["q1", "q2", "q3"], favoriteIds: [] },
          { category: "면허/행정처분/처벌" },
        );
        expect(result.map((q) => q.id)).toEqual(["q1", "q3"]);
      });

      it("분야를 주지 않으면 전부 남긴다(기존 동작)", () => {
        const result = buildQuizQuestions(
          "wrong",
          { all: mixed, wrongIds: ["q1", "q2", "q3"], favoriteIds: [] },
          {},
        );
        expect(result.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
      });

      it("그 분야에 오답이 없으면 빈 배열이다", () => {
        const result = buildQuizQuestions(
          "wrong",
          { all: mixed, wrongIds: ["q2"], favoriteIds: [] },
          { category: "면허/행정처분/처벌" },
        );
        expect(result).toEqual([]);
      });

      it("분야로 걸러도 지정 id 순서를 보존한다", () => {
        const result = buildQuizQuestions(
          "wrong",
          { all: mixed, wrongIds: ["q3", "q2", "q1"], favoriteIds: [] },
          { category: "면허/행정처분/처벌" },
        );
        expect(result.map((q) => q.id)).toEqual(["q3", "q1"]);
      });
    });
  });

  describe("favorite 모드", () => {
    it("지정 id만, 순서를 보존해 반환한다", () => {
      const favoriteIds = ["q3", "q7", "q0"];
      const result = buildQuizQuestions("favorite", {
        all,
        wrongIds: [],
        favoriteIds,
      });
      expect(result.map((q) => q.id)).toEqual(["q3", "q7", "q0"]);
    });

    it("존재하지 않는 id는 무시한다", () => {
      const result = buildQuizQuestions("favorite", {
        all,
        wrongIds: [],
        favoriteIds: ["q3", "missing", "q7"],
      });
      expect(result.map((q) => q.id)).toEqual(["q3", "q7"]);
    });
  });

  describe("questionIds 지정 (특정 문제만)", () => {
    it("모드와 무관하게 지정 id만 순서대로 반환", () => {
      const result = buildQuizQuestions(
        "random",
        { all, wrongIds: [], favoriteIds: [] },
        { questionIds: ["q9", "q3"] },
      );
      expect(result.map((q) => q.id)).toEqual(["q9", "q3"]);
    });

    it("단일 id면 그 문제 1개만", () => {
      const result = buildQuizQuestions(
        "random",
        { all, wrongIds: [], favoriteIds: [] },
        { questionIds: ["q42"] },
      );
      expect(result.map((q) => q.id)).toEqual(["q42"]);
    });

    it("존재하지 않는 id는 무시", () => {
      const result = buildQuizQuestions(
        "random",
        { all, wrongIds: [], favoriteIds: [] },
        { questionIds: ["q5", "nope"] },
      );
      expect(result.map((q) => q.id)).toEqual(["q5"]);
    });
  });

  describe("assigned 모드 (교수자 지정 출제)", () => {
    it("지정 목록만, 지정 순서대로 반환한다", () => {
      const result = buildQuizQuestions(
        "assigned",
        { all, wrongIds: [], favoriteIds: [] },
        { questionIds: ["q7", "q2", "q40"] },
      );
      expect(result.map((q) => q.id)).toEqual(["q7", "q2", "q40"]);
    });

    it("목록이 없으면 빈 배열 — 개인 데이터로 흘러내리지 않는다", () => {
      const result = buildQuizQuestions("assigned", {
        all,
        wrongIds: ["q1"],
        favoriteIds: ["q2"],
      });
      expect(result).toEqual([]);
    });

    it("존재하지 않는 id는 무시한다", () => {
      const result = buildQuizQuestions(
        "assigned",
        { all, wrongIds: [], favoriteIds: [] },
        { questionIds: ["q3", "없는문제"] },
      );
      expect(result.map((q) => q.id)).toEqual(["q3"]);
    });
  });

  describe("sequential 모드", () => {
    it("startNumber 이상인 문제를 번호 오름차순으로 전부 반환", () => {
      const result = buildQuizQuestions(
        "sequential",
        { all, wrongIds: [], favoriteIds: [] },
        { startNumber: 45 },
      );
      // all은 q0~q49(번호 0~49). 45 이상 → 45,46,47,48,49.
      expect(result.map((q) => q.number)).toEqual([45, 46, 47, 48, 49]);
    });

    it("startNumber 미지정이면 1번부터 전부(번호순)", () => {
      const result = buildQuizQuestions("sequential", {
        all,
        wrongIds: [],
        favoriteIds: [],
      });
      // 기본 시작 번호는 1 — 번호 0(q0)은 제외된다(실데이터는 1번부터).
      expect(result[0].number).toBe(1);
      expect(result[result.length - 1].number).toBe(49);
    });

    it("범위를 벗어난 startNumber는 빈 배열", () => {
      const result = buildQuizQuestions(
        "sequential",
        { all, wrongIds: [], favoriteIds: [] },
        { startNumber: 999 },
      );
      expect(result).toEqual([]);
    });
  });

  describe("분야 필터 (opts.category)", () => {
    const categorized: Question[] = [
      { ...makeQuestion("q0"), category: "동영상문제" },
      { ...makeQuestion("q1"), category: "사진 및 상황문제" },
      { ...makeQuestion("q2"), category: "동영상문제" },
      { ...makeQuestion("q3"), category: "면허/행정처분/처벌" },
    ];

    it("random 모드에서 지정 분야만 출제한다", () => {
      const result = buildQuizQuestions(
        "random",
        { all: categorized, wrongIds: [], favoriteIds: [] },
        { category: "동영상문제" },
      );
      expect(result.map((q) => q.id).sort()).toEqual(["q0", "q2"]);
    });

    it("category 미지정이면 전체에서 출제한다", () => {
      const result = buildQuizQuestions("random", {
        all: categorized,
        wrongIds: [],
        favoriteIds: [],
      });
      expect(result).toHaveLength(4);
    });

    it("해당 분야가 없으면 빈 배열", () => {
      const result = buildQuizQuestions(
        "random",
        { all: categorized, wrongIds: [], favoriteIds: [] },
        { category: "없는분야" },
      );
      expect(result).toEqual([]);
    });
  });

  describe("random / mock 모드", () => {
    it("길이는 min(40, all.length)이고 모든 결과가 all의 원소다", () => {
      for (const mode of ["random", "mock"] as const) {
        const result = buildQuizQuestions(mode, {
          all,
          wrongIds: [],
          favoriteIds: [],
        });
        expect(result).toHaveLength(Math.min(40, all.length));
        const allIds = new Set(all.map((q) => q.id));
        for (const q of result) {
          expect(allIds.has(q.id)).toBe(true);
        }
        // 중복 없음
        expect(new Set(result.map((q) => q.id)).size).toBe(result.length);
      }
    });

    it("all이 40개 미만이면 가능한 만큼만 반환한다", () => {
      const few = all.slice(0, 10);
      const result = buildQuizQuestions("random", {
        all: few,
        wrongIds: [],
        favoriteIds: [],
      });
      expect(result).toHaveLength(10);
    });
  });

  describe("random 모드 — 안 푼 문제 우선", () => {
    const ids = (qs: Question[]) => qs.map((q) => q.id);

    it("안 푼 문제가 40개 이상이면 안 푼 문제만 낸다", () => {
      const solvedIds = ["q0", "q1", "q2", "q3", "q4"]; // 50개 중 5개 풂 → 45개 남음
      for (let i = 0; i < 20; i += 1) {
        const result = buildQuizQuestions("random", {
          all,
          wrongIds: [],
          favoriteIds: [],
          solvedIds,
        });
        expect(result).toHaveLength(40);
        expect(ids(result).some((id) => solvedIds.includes(id))).toBe(false);
      }
    });

    it("안 푼 문제가 모자라면 전부 넣고 나머지를 푼 문제로 채운다", () => {
      const unsolved = ["q40", "q41", "q42"];
      const solvedIds = ids(all).filter((id) => !unsolved.includes(id));
      const result = buildQuizQuestions("random", {
        all,
        wrongIds: [],
        favoriteIds: [],
        solvedIds,
      });
      expect(result).toHaveLength(40);
      expect(new Set(ids(result)).size).toBe(40);
      for (const id of unsolved) expect(ids(result)).toContain(id);
    });

    it("모두 풀었으면 전체에서 무작위 40개", () => {
      const result = buildQuizQuestions("random", {
        all,
        wrongIds: [],
        favoriteIds: [],
        solvedIds: ids(all),
      });
      expect(result).toHaveLength(40);
    });

    it("분야 필터 안에서 안 푼 문제를 고른다", () => {
      const categorized = all.map((q, i) => ({
        ...q,
        category: i < 10 ? "A" : "B",
      }));
      const result = buildQuizQuestions(
        "random",
        {
          all: categorized,
          wrongIds: [],
          favoriteIds: [],
          solvedIds: ["q0", "q1"],
        },
        { category: "A" },
      );
      // 분야 A는 10문제뿐 — 안 푼 8개를 모두 넣고 푼 2개로 채운다.
      expect(result).toHaveLength(10);
      expect(result.every((q) => q.category === "A")).toBe(true);
      for (let i = 2; i < 10; i += 1) expect(ids(result)).toContain(`q${i}`);
    });

    it("모의고사는 푼 문제 여부를 따지지 않는다", () => {
      const solvedIds = ids(all).slice(0, 45);
      const seen = new Set<string>();
      for (let i = 0; i < 20; i += 1) {
        const result = buildQuizQuestions("mock", {
          all,
          wrongIds: [],
          favoriteIds: [],
          solvedIds,
        });
        for (const id of ids(result)) seen.add(id);
      }
      expect([...seen].some((id) => solvedIds.includes(id))).toBe(true);
    });
  });
});
