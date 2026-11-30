import type { Question, QuestionHistory } from "@/lib/types";
import { QUESTION_CATEGORIES } from "@/lib/data/questionCategories";

/** 한 분야의 개인 성적. */
export interface CategoryStat {
  category: string;
  /** 화면 표시용 짧은 라벨 */
  label: string;
  /** 그 분야의 전체 문항 수 */
  total: number;
  /** 한 번이라도 푼 문항 수 */
  solved: number;
  /** 누적 시도 횟수(같은 문제 재시도 포함) */
  attempts: number;
  /** 누적 정답 횟수 */
  correct: number;
  /**
   * 시도 기준 정답률(0~1). 시도가 없으면 null — 0%와 구별해야 한다.
   * (아직 안 푼 분야를 "정답률 0%"로 표시하면 약점으로 오해된다.)
   */
  accuracy: number | null;
}

/**
 * 분야별 개인 성적을 낸다 — 순수 함수.
 *
 * 분야 목록은 QUESTION_CATEGORIES 순서를 그대로 쓴다. 한 문제도 없는 분야는
 * 빼지 않는다(문제 데이터가 비어 있을 때 표가 통째로 사라지지 않게).
 */
export function buildCategoryStats(
  questions: Question[],
  history: QuestionHistory,
): CategoryStat[] {
  const byCategory = new Map<string, CategoryStat>();
  for (const { value, label } of QUESTION_CATEGORIES) {
    byCategory.set(value, {
      category: value,
      label,
      total: 0,
      solved: 0,
      attempts: 0,
      correct: 0,
      accuracy: null,
    });
  }

  for (const q of questions) {
    // 목록에 없는 분야(데이터가 앞서 나간 경우)도 집계에서 빠지지 않게 한다.
    let stat = byCategory.get(q.category);
    if (!stat) {
      stat = {
        category: q.category,
        label: q.category,
        total: 0,
        solved: 0,
        attempts: 0,
        correct: 0,
        accuracy: null,
      };
      byCategory.set(q.category, stat);
    }

    stat.total += 1;

    const entry = history[q.id];
    if (!entry) continue;
    stat.solved += 1;
    stat.attempts += entry.attempts;
    stat.correct += entry.correct;
  }

  for (const stat of byCategory.values()) {
    stat.accuracy = stat.attempts === 0 ? null : stat.correct / stat.attempts;
  }

  return [...byCategory.values()];
}

/**
 * 분야별 오답노트 문항 수 — 순수 함수.
 *
 * "약한 분야"에서 그 분야의 틀린 문제만 복습할 수 있는지, 몇 개인지 알려면
 * 필요하다. 오답노트는 questionId만 들고 있어서 분야를 알려면 문제 데이터와
 * 맞춰 봐야 한다.
 *
 * 문제 데이터에 없는 id(세트 교체로 사라진 문항)는 세지 않는다 — 버튼에
 * "3개"라고 띄워 놓고 눌렀더니 빈 세션이 되는 일을 막는다.
 *
 * @returns 분야 → 오답 수. 오답이 없는 분야는 키가 없다.
 */
export function wrongCountsByCategory(
  questions: Question[],
  wrongIds: string[],
): Map<string, number> {
  const categoryById = new Map(questions.map((q) => [q.id, q.category]));
  const counts = new Map<string, number>();

  for (const id of wrongIds) {
    const category = categoryById.get(id);
    if (category === undefined) continue;
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return counts;
}

/**
 * 약한 분야 — 정답률 낮은 순. 아직 풀지 않은 분야는 제외한다(약점이 아니라 미시작).
 *
 * @param minAttempts 이보다 적게 시도한 분야는 제외. 1~2번 시도로 0%/100%가
 *   튀는 것을 막는다. 기본 3 — 한 분야를 세 번은 봐야 경향이라 부를 수 있다.
 */
export function weakCategories(
  stats: CategoryStat[],
  minAttempts = 3,
): CategoryStat[] {
  return stats
    .filter((s) => s.attempts >= minAttempts && s.accuracy !== null)
    .sort(
      (a, b) =>
        (a.accuracy ?? 0) - (b.accuracy ?? 0) ||
        // 정답률이 같으면 많이 푼 분야를 먼저 — 표본이 큰 쪽이 더 믿을 만하다.
        b.attempts - a.attempts ||
        a.label.localeCompare(b.label),
    );
}
