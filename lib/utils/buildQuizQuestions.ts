import type { Question, QuizMode } from "@/lib/types";
import { pickRandom } from "@/lib/utils/pickRandom";

/** 한 세션에 출제할 문제 수 (문제가 적으면 가능한 만큼). */
const SESSION_SIZE = 40;

/**
 * 모드에 따라 세션 문제 목록을 구성하는 순수 함수.
 * - opts.questionIds 지정 시: **모드와 무관하게** 그 id들만(순서 보존). 오답노트에서
 *   특정 문제 1개만 다시 풀기 등에 사용. 존재하지 않는 id는 무시.
 * - random: **아직 안 푼 문제**에서 무작위 40개. 안 푼 문제가 40개보다 적으면
 *   모자란 만큼 푼 문제에서 무작위로 채운다(모두 풀었으면 전체에서 무작위).
 *   opts.category가 주어지면 해당 분야로 먼저 거른다. 푼 문제 목록은 sources.solvedIds.
 * - mock: 전체에서 무작위 40개 — 실전 연습이라 푼 문제 여부를 따지지 않는다.
 * - sequential: opts.startNumber 이상인 문제를 **번호 오름차순으로 전부**(테스트용).
 * - wrong | favorite: 지정 id에 해당하는 문제만, 지정 id의 **순서를 보존**.
 *   (최근 우선 정렬은 호출측 책임. 존재하지 않는 id는 무시.)
 *   opts.category가 주어지면 그 분야만 남긴다 — 통계의 "약한 분야"에서
 *   그 분야에서 틀린 문제만 복습하는 데 쓴다.
 * - assigned: 교수자가 지정한 문제만 — 목록은 opts.questionIds로 들어온다.
 *   목록 없이 들어오면 빈 배열(개인 데이터로 흘러내리지 않게 한다).
 * - 결과가 비어도 그대로 빈 배열 반환(빈 상태는 UI가 처리).
 *
 * 순수 함수 — Date.now()/Math.random()을 직접 호출하지 않는다.
 * 랜덤이 필요한 random/mock은 pickRandom에 위임한다.
 */
export function buildQuizQuestions(
  mode: QuizMode,
  sources: {
    all: Question[];
    wrongIds: string[];
    favoriteIds: string[];
    /** 한 번이라도 답한 문제 id — random 모드에서 안 푼 문제를 먼저 고르는 데 쓴다. */
    solvedIds?: string[];
  },
  opts: { category?: string; startNumber?: number; questionIds?: string[] } = {},
): Question[] {
  const { all, wrongIds, favoriteIds } = sources;
  const { category, startNumber, questionIds } = opts;

  // 명시적 id 지정 — 모드보다 우선. 지정 순서를 보존하고 없는 id는 무시.
  if (questionIds && questionIds.length > 0) {
    const byId = new Map(all.map((q) => [q.id, q]));
    return questionIds
      .map((id) => byId.get(id))
      .filter((q): q is Question => q !== undefined);
  }

  if (mode === "sequential") {
    const start = startNumber ?? 1;
    return [...all]
      .sort((a, b) => a.number - b.number)
      .filter((q) => q.number >= start);
  }

  if (mode === "random" || mode === "mock") {
    const pool = category
      ? all.filter((q) => q.category === category)
      : all;
    if (mode === "mock") return pickRandom(pool, SESSION_SIZE);

    const solved = new Set(sources.solvedIds ?? []);
    const fresh = pool.filter((q) => !solved.has(q.id));
    const picked = pickRandom(fresh, SESSION_SIZE);
    if (picked.length >= SESSION_SIZE) return picked;

    // 안 푼 문제가 모자라면 푼 문제로 채우고, 순서는 다시 섞는다
    // (안 푼 문제가 앞에 몰려 있으면 "새 문제는 앞쪽"이라는 게 드러난다).
    const filler = pickRandom(
      pool.filter((q) => solved.has(q.id)),
      SESSION_SIZE - picked.length,
    );
    return pickRandom([...picked, ...filler], SESSION_SIZE);
  }

  // 지정 출제는 목록이 전부다 — questionIds가 비었으면 풀 문제가 없는 것이다.
  // 여기서 빈 배열로 끊지 않으면 아래 분기가 즐겨찾기로 흘러내린다.
  if (mode === "assigned") return [];

  const ids = mode === "wrong" ? wrongIds : favoriteIds;
  const byId = new Map(all.map((q) => [q.id, q]));
  // 지정 id 순서를 보존하면서 존재하는 문제만 추린다.
  // 분야가 지정되면 그 분야만 — 없으면 전부(기존 동작).
  return ids
    .map((id) => byId.get(id))
    .filter((q): q is Question => q !== undefined)
    .filter((q) => !category || q.category === category);
}
