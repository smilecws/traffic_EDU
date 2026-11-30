import type { QuestionHistory } from "@/lib/types";
import { getItem, setItem } from "@/lib/utils/storage";

/**
 * 문제별 시도/정답 횟수 (localStorage).
 *
 * `quiz:stats`는 맞힌/틀린 **총 개수**만, `quiz:solved`는 푼 적 있는지 여부만,
 * `quiz:wrongNotes`는 틀린 **문제 목록**만 안다. 어느 것도 "이 분야를 몇 번
 * 시도해서 몇 번 맞혔는지"를 답하지 못한다 — 분야별 정답률을 시도 기준으로
 * 내려면 문제별 누적이 따로 필요하다.
 *
 * 같은 문제를 다시 풀면 attempts가 계속 늘어난다. 그래서 오답노트(문제 기준)와
 * 달리 "두 번째에 맞혔다"가 수치에 반영된다.
 *
 * 개인 기기에만 저장한다(서버로 보내지 않는다).
 */
const HISTORY_KEY = "quiz:questionHistory";

/** 저장된 값을 신뢰하지 않고 숫자 쌍만 걸러 읽는다. */
function normalize(raw: unknown): QuestionHistory {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const out: QuestionHistory = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const { attempts, correct } = value as Record<string, unknown>;
    if (typeof attempts !== "number" || !Number.isFinite(attempts)) continue;
    if (typeof correct !== "number" || !Number.isFinite(correct)) continue;
    if (attempts <= 0) continue;
    // 맞힌 횟수가 시도보다 많을 수는 없다 — 깨진 값은 시도 수로 눌러 둔다.
    out[id] = { attempts, correct: Math.min(Math.max(correct, 0), attempts) };
  }
  return out;
}

/** 문제별 누적 이력. */
export function getQuestionHistory(): QuestionHistory {
  return normalize(getItem<unknown>(HISTORY_KEY, {}));
}

/** 한 문제의 채점 결과를 누적한다(문제당 1회 호출). */
export function recordQuestionAttempt(
  questionId: string,
  correct: boolean,
): void {
  const history = getQuestionHistory();
  const prev = history[questionId] ?? { attempts: 0, correct: 0 };
  history[questionId] = {
    attempts: prev.attempts + 1,
    correct: prev.correct + (correct ? 1 : 0),
  };
  setItem(HISTORY_KEY, history);
}
