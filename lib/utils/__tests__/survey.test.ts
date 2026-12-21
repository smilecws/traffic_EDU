import { describe, expect, it } from "vitest";
import { parseFrequency, parseRatings } from "@/lib/utils/survey";

/**
 * `parseRatings`는 서버 라우트가 요청 본문을 믿지 않고 통과시키는 관문이다.
 * 보안 규칙이 하던 "1~5 정수인가" 검사를 이제 여기서 한다 —
 * `survey_responses`는 클라이언트 쓰기가 막혀 있고 서버만 기록하기 때문이다.
 */

const valid = { ease: 5, recall: 4, law: 3, relicense: 2, reuse: 1 };

describe("parseRatings", () => {
  it("다섯 문항이 1~5 정수면 통과한다", () => {
    expect(parseRatings(valid)).toEqual(valid);
  });

  it("모르는 필드는 떨어뜨린다 — 임의 필드가 Firestore로 새지 않는다", () => {
    expect(parseRatings({ ...valid, evil: "x", g: "다른회차" })).toEqual(valid);
  });

  it("필수 문항이 하나라도 빠지면 null", () => {
    expect(parseRatings({ ease: 5, recall: 4, law: 3, relicense: 2 })).toBeNull();
  });

  it("선택 문항(재취득)은 비워도 통과하고, 결과에서 키가 빠진다", () => {
    const { relicense: _skip, ...required } = valid;
    void _skip;
    expect(parseRatings(required)).toEqual(required);
    expect(parseRatings({ ...required, relicense: null })).toEqual(required);
  });

  it("선택 문항이라도 값이 있으면 1~5여야 한다", () => {
    expect(parseRatings({ ...valid, relicense: 0 })).toBeNull();
  });

  it("범위를 벗어나면 null", () => {
    expect(parseRatings({ ...valid, ease: 0 })).toBeNull();
    expect(parseRatings({ ...valid, ease: 6 })).toBeNull();
  });

  it("정수가 아니면 null", () => {
    expect(parseRatings({ ...valid, recall: 4.5 })).toBeNull();
    expect(parseRatings({ ...valid, recall: "5" })).toBeNull();
    expect(parseRatings({ ...valid, recall: null })).toBeNull();
  });

  it("객체가 아니면 null", () => {
    expect(parseRatings(null)).toBeNull();
    expect(parseRatings("5")).toBeNull();
    expect(parseRatings([5, 4, 3])).toBeNull();
  });
});

describe("parseFrequency", () => {
  it("보기 번호 1~5만 받는다", () => {
    expect(parseFrequency(1)).toBe(1);
    expect(parseFrequency(5)).toBe(5);
    expect(parseFrequency(0)).toBeNull();
    expect(parseFrequency(6)).toBeNull();
    expect(parseFrequency("2")).toBeNull();
    expect(parseFrequency(undefined)).toBeNull();
  });
});
