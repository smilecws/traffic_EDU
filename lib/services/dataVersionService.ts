import { getItem, removeItem, setItem } from "@/lib/utils/storage";

/**
 * 문제 데이터 버전 — 문제 세트가 바뀌어 **기존 기록을 믿을 수 없을 때** 올린다.
 *
 * 개인 기록(통계·오답노트·즐겨찾기 등)은 전부 `questionId = 문제번호` 로 저장된다.
 * 그래서 문제 세트가 교체되면 같은 번호가 다른 문제를 가리키게 되고, "틀린 문제
 * 다시 풀기"가 풀어 본 적 없는 문제를 꺼내 온다. 번호별로 골라내는 것보다
 * 한 번 비우는 쪽이 정확하고 설명하기도 쉽다.
 *
 * 버전 이력
 * - 1: 1000문항 세트 (버전 키가 없던 시기 — 값이 없으면 1로 본다)
 * - 2: 2026-11-30 1136문항 세트로 교체. 1~1000번 중 72개가 다른 문제로 바뀜.
 */
export const CURRENT_DATA_VERSION = 2;

const DATA_VERSION_KEY = "quiz:dataVersion";

/**
 * 문제번호에 매여 있어 세트 교체 시 의미를 잃는 키들.
 *
 * 여기 없는 키는 보존한다 — 교육 회차 코드(`quiz:groupCode`), 설문 상태
 * (`quiz:survey*`), 관리자 화면 설정(`quiz:adminBranch`, `quiz:adminSurvey`),
 * 지정 출제(`quiz:assignment`, 자체 만료 있음)는 문제 내용과 무관하다.
 */
const QUESTION_SCOPED_KEYS = [
  "quiz:stats",
  "quiz:wrongNotes",
  "quiz:favorites",
  "quiz:recentResults",
  "quiz:mockHistory",
  "quiz:savedSessionIds",
  "quiz:globalAggregate",
  // 푼 문제 집합. 남겨 두면 새 문항이 "이미 푼 문제"로 취급돼
  // '안 푼 문제부터 출제'가 교체 직후부터 어긋난다.
  // 문제별 시도/정답 누적. 번호가 다른 문제를 가리키면 분야별 정답률이 거짓이 된다.
  "quiz:questionHistory",
  "quiz:solved",
  // 위를 지우면 오답노트에서 다시 옮겨 담는 1회 표시도 같이 지워 둔다
  // (오답노트도 함께 비우므로 결과는 빈 집합이고, 상태가 앞뒤로 맞는다).
  "quiz:solved:seeded",
] as const;

/**
 * 저장된 데이터 버전이 낮으면 문제번호 기반 기록을 1회 비우고 버전을 올린다.
 *
 * 앱 진입 시 **다른 어떤 읽기보다 먼저** 한 번 호출해야 한다(QueryProvider 모듈
 * 로드 시점). 처음 방문한 기기에서도 버전 도장만 찍고 지나간다(지울 것이 없다).
 *
 * @returns 실제로 비웠으면 true.
 */
export function resetStaleQuestionData(): boolean {
  if (typeof window === "undefined") return false;

  const stored = getItem<unknown>(DATA_VERSION_KEY, 1);
  const version =
    typeof stored === "number" && Number.isFinite(stored) ? stored : 1;
  if (version >= CURRENT_DATA_VERSION) return false;

  for (const key of QUESTION_SCOPED_KEYS) removeItem(key);
  setItem<number>(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
  return true;
}
