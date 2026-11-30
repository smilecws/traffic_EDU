// 분야별 오답률 집계 — 순수 로직만. (Firestore·외부 의존성 없음)
//
// aggregate.mjs에서 떼어 둔 이유는 테스트 때문이다. aggregate.mjs는
// firebase-admin을 import하므로 앱의 vitest에서 불러올 수 없다.

import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * 분야를 차트에 올릴 최소 응답 수.
 *
 * 1~2회 응답으로 0%나 100%가 나오면 분야 순위가 통째로 뒤집힌다. 내 통계의
 * 약한 분야(lib/utils/categoryStats.ts)와 같은 기준을 쓴다 — 화면이 둘인데
 * 기준이 다르면 같은 분야가 한쪽에서만 약점으로 보인다.
 */
export const CATEGORY_MIN_ATTEMPTS = 3;

/**
 * 이번 실행에 쓸 분야 최소 응답 수를 정한다.
 *
 * 환경변수 CATEGORY_MIN_ATTEMPTS로 덮어쓸 수 있다. 데이터가 얇을 때 기준 3을
 * 그대로 두면 차트가 통째로 비는데, 그게 "집계가 고장났다"와 구별되지 않는다.
 * 실행마다 넘길 수 있게 둬서, 쌓이기 전에도 낮춰 확인할 수 있게 한다.
 *
 * 1 미만이거나 숫자가 아니면 기본값을 쓴다 — 0이면 분모가 0인 분야가 들어온다.
 */
export function resolveCategoryMinAttempts(raw) {
  if (raw == null || raw === "") return CATEGORY_MIN_ATTEMPTS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) {
    console.warn(
      `CATEGORY_MIN_ATTEMPTS 값이 올바르지 않습니다(${raw}) — 기본값 ${CATEGORY_MIN_ATTEMPTS}을 씁니다.`,
    );
    return CATEGORY_MIN_ATTEMPTS;
  }
  return parsed;
}

/**
 * questionId → 분야 맵을 문제 데이터에서 읽는다.
 *
 * 분야 정보가 없으면(파일이 없거나 깨졌으면) null을 돌려준다. 호출측은 분야
 * 집계만 건너뛰고 Top 50은 그대로 낸다 — 보조 지표 하나 때문에 집계 전체를
 * 실패시키지 않는다.
 *
 * @param rootDir 저장소 루트. public/data/questions_kor.json을 그 아래에서 찾는다.
 */
export function loadCategoryMap(rootDir) {
  const path = join(rootDir, "public", "data", "questions_kor.json");
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    console.warn(`분야 매핑을 읽지 못했습니다(${path}): ${err.message}`);
    return null;
  }
  return buildCategoryMap(parsed);
}

/**
 * 파싱된 문제 배열에서 questionId → 분야 맵을 만든다. 쓸 게 없으면 null.
 * (파일 입출력과 떼어 둬야 테스트할 수 있다.)
 */
export function buildCategoryMap(parsed) {
  if (!Array.isArray(parsed)) return null;

  const map = new Map();
  for (const q of parsed) {
    if (!q || typeof q !== "object") continue;
    const num = q.question_number;
    const category = q.category;
    if (typeof num !== "number" || typeof category !== "string") continue;
    if (category.length === 0) continue;
    // 앱이 questionId로 쓰는 값과 같은 형태여야 조인된다
    // (questionsService: id = String(question_number)).
    map.set(String(num), category);
  }
  return map.size > 0 ? map : null;
}

/**
 * 분야별 시도/오답을 합산해 오답률 내림차순으로 돌려준다.
 *
 * Top 50으로는 낼 수 없는 수치다 — 가장 많이 틀리는 50문제만 모은 편향된
 * 표본이어서, 그것을 분야별로 합산하면 "분야 오답률"이 아니라 "어느 분야가
 * Top 50에 많이 들었나"가 나온다. 그래서 전체 로그 누적을 받아 따로 합산한다.
 *
 * @param attempts Map<questionId, 시도수> — 전체 로그 누적
 * @param wrong Map<questionId, 오답수> — 전체 로그 누적
 * @param categoryMap Map<questionId, 분야>
 * @param minAttempts 이보다 응답이 적은 분야는 제외
 */
export function buildCategoryStats(
  attempts,
  wrong,
  categoryMap,
  minAttempts = CATEGORY_MIN_ATTEMPTS,
) {
  const sums = new Map(); // Map<category, {attempts, wrong}>
  for (const [questionId, attemptCount] of attempts.entries()) {
    const category = categoryMap.get(questionId);
    // 집계에만 있고 현재 문제 데이터에 없는 번호 — 세트 교체 직후에 생길 수 있다.
    if (!category) continue;
    const entry = sums.get(category) ?? { attempts: 0, wrong: 0 };
    entry.attempts += attemptCount;
    entry.wrong += wrong.get(questionId) ?? 0;
    sums.set(category, entry);
  }

  const rows = [];
  for (const [category, sum] of sums.entries()) {
    if (sum.attempts < minAttempts) continue;
    rows.push({
      category,
      attempts: sum.attempts,
      wrong: sum.wrong,
      wrongRate: Math.round((sum.wrong / sum.attempts) * 10000) / 10000,
    });
  }

  // 오답률 내림차순 → 응답 수 내림차순 → 이름순(결정적)
  rows.sort(
    (x, y) =>
      y.wrongRate - x.wrongRate ||
      y.attempts - x.attempts ||
      x.category.localeCompare(y.category),
  );
  return rows;
}
