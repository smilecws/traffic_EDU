/**
 * 집계 임계값("최소 응답 수")을 환경변수에서 읽는 공용 규칙.
 *
 * 임계값이 필요한 자리가 둘이다 — Top N(`aggregate.mjs`)과 분야 차트
 * (`categoryAggregate.mjs`). 둘 다 같은 함정을 갖는다.
 *
 *  - 낮으면 분모가 1~2건인 문항·분야가 오답률 100%로 상위를 차지한다.
 *    작은 표본이 극단값을 내기 때문이고, 그러면 "가장 많이 틀린 것"이 아니라
 *    "응답이 가장 적은 것"을 보여주는 목록이 된다.
 *  - 높으면 데이터가 얇을 때 목록이 통째로 빈다. 그리고 빈 화면은
 *    **"집계가 고장났다"와 구별되지 않는다.**
 *
 * 그래서 어느 쪽도 상수 하나로 고정할 수 없다. 기본값은 데이터가 쌓인 상태를
 * 기준으로 잡고, 실행마다 환경변수로 낮출 수 있게 둔다(워크플로의 수동 실행
 * 입력으로 이어진다).
 *
 * 검증 규칙을 한 군데 두는 이유: 양쪽에서 각자 파싱하면 한쪽만 고쳐져
 * "0을 넣었더니 한쪽은 막고 한쪽은 분모 0을 허용하는" 식으로 갈라진다.
 */

/**
 * 환경변수 값에서 최소 응답 수를 정한다.
 *
 * 비어 있으면 기본값을 쓴다. 1 미만·정수 아님·숫자 아님이면 경고하고 기본값을
 * 쓴다 — 0을 허용하면 분모가 0인 항목이 들어와 오답률이 NaN이 된다.
 *
 * @param raw 환경변수 값(없으면 null/undefined/"")
 * @param options.fallback 기본값
 * @param options.name 경고 문구에 쓸 환경변수 이름
 * @returns 1 이상의 정수
 */
export function resolveMinAttempts(raw, { fallback, name }) {
  if (raw == null || raw === "") return fallback;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) {
    console.warn(
      `${name} 값이 올바르지 않습니다(${raw}) — 기본값 ${fallback}을 씁니다.`,
    );
    return fallback;
  }
  return parsed;
}
