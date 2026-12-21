/**
 * 만족도 조사의 순수 규칙 — 문항 목록, 척도 범위, 주관식 정리.
 *
 * 브라우저와 서버 라우트가 **같은 기준으로** 검증해야 한다. 화면에서 통과한
 * 입력이 서버에서 거부되면 교육생은 이유를 알 수 없고, 반대면 검증이 없는
 * 것과 같다. 그래서 localStorage도 네트워크도 모르는 이 모듈에 모아 둔다.
 */

/** 주관식 최대 길이. 보안 규칙의 상한과 동일하게 유지할 것. */
export const COMMENT_MAX_LENGTH = 200;

/** 척도 선택지 — 1~5. */
export const RATING_SCALE = [1, 2, 3, 4, 5] as const;

/**
 * 척도 문항 — 「교통안전 모의학습 앱 이용 만족도 조사」 지면 설문과 같은 문항.
 * **5가 항상 긍정**("매우 그렇다")이어야 평균을 그대로 만족도로 읽을 수 있다.
 *
 * `optional`인 문항은 해당자만 답한다(4번 — 운전면허 재취득 예정자).
 * 답하지 않으면 그 문항만 집계에서 빠진다.
 *
 * id는 Firestore 문서의 키다. 바꾸면 예전 응답이 새 문항으로 잡히지 않으므로,
 * 바꾼 문항은 `LEGACY_SURVEY_QUESTIONS`로 옮겨 관리자 화면에서 계속 보이게 한다.
 */
export const SURVEY_QUESTIONS = [
  { id: "ease", label: "앱은 사용방법이 쉽고 편리하다.", optional: false },
  {
    id: "recall",
    label: "앱은 교통안전교육에서 배운 내용을 다시 떠올리는 데 도움이 된다.",
    optional: false,
  },
  {
    id: "law",
    label: "앱은 교통법규 및 안전운전 방법을 이해하는 데 도움이 된다.",
    optional: false,
  },
  {
    id: "relicense",
    label: "앱은 운전면허 재취득을 준비하는 데 도움이 될 것 같다.",
    optional: true,
  },
  {
    id: "reuse",
    label:
      "교육이 끝난 후에도 교통안전 학습을 위해 모의학습 앱을 지속적으로 이용할 의향이 있다.",
    optional: false,
  },
] as const;

/** 선택 문항 안내 — 4번 문항 아래에 붙는다. */
export const OPTIONAL_QUESTION_NOTE = "운전면허 재취득 예정자만 응답해 주세요.";

/**
 * 예전(2026-12 이전) 설문 문항. 새로 받지는 않지만, 시범운영 기간에 쌓인
 * 응답을 관리자 화면·CSV에서 계속 볼 수 있도록 집계에만 남겨 둔다.
 */
export const LEGACY_SURVEY_QUESTIONS = [
  { id: "overall", label: "전반적으로 만족하셨나요?" },
  { id: "useful", label: "교육 내용이 업무에 도움이 되었나요?" },
  { id: "instructor", label: "강사의 설명이 이해하기 쉬웠나요?" },
] as const;

/** 척도 문항 id. */
export type SurveyRatingId = (typeof SURVEY_QUESTIONS)[number]["id"];

/** 선택 문항 id. */
type OptionalRatingId = Extract<
  (typeof SURVEY_QUESTIONS)[number],
  { optional: true }
>["id"];

/** 문항 id → 1~5 점수. 선택 문항은 답하지 않으면 키가 없다. */
export type SurveyRatings = Omit<Record<SurveyRatingId, number>, OptionalRatingId> &
  Partial<Record<OptionalRatingId, number>>;

/**
 * 추가문항 — 향후 이용 빈도. 척도가 아니라 보기 중 하나를 고르는 문항이라
 * 평균을 내지 않고 보기별 응답 수로만 본다. 값은 1~5(보기 번호).
 */
export const FREQUENCY_QUESTION =
  "향후 교통안전 모의학습 앱을 얼마나 자주 이용할 계획입니까?";

export const FREQUENCY_OPTIONS = [
  { value: 1, label: "거의 매일" },
  { value: 2, label: "주 1~3회" },
  { value: 3, label: "월 1~3회" },
  { value: 4, label: "필요한 경우에만" },
  { value: 5, label: "이용할 계획 없음" },
] as const;

/** 척도 점수가 1~5 정수인지. */
export function isValidRating(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 5;
}

/**
 * 임의의 입력에서 점수표를 꺼낸다. 필수 문항이 하나라도 1~5 정수가 아니면 null.
 * 선택 문항은 없거나 null이면 빼고, 값이 있는데 1~5가 아니면 null.
 * 서버 라우트가 본문을 믿지 않고 통과시키는 관문이다.
 */
export function parseRatings(raw: unknown): SurveyRatings | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const { id, optional } of SURVEY_QUESTIONS) {
    const value = source[id];
    if (optional && (value === undefined || value === null)) continue;
    if (!isValidRating(value)) return null;
    out[id] = value;
  }
  return out as SurveyRatings;
}

/** 이용 빈도 보기 번호(1~5)를 꺼낸다. 아니면 null. */
export function parseFrequency(raw: unknown): number | null {
  return isValidRating(raw) ? raw : null;
}

/**
 * 주관식 입력을 저장 가능한 형태로 다듬는다.
 * 제어문자를 지우고 공백을 접은 뒤 상한 길이로 자른다. 비면 빈 문자열.
 */
export function normalizeComment(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, COMMENT_MAX_LENGTH);
}
