import { describe, expect, it } from "vitest";
import {
  FRESH_STALE_MS,
  PAST_STALE_MS,
  adminQueryKeys,
  monthStaleTime,
  rangeStaleTime,
} from "../adminQueryCache";

// 2026-12-01 10:00 KST
const NOW = Date.UTC(2026, 11, 1, 1, 0, 0);

describe("rangeStaleTime", () => {
  it("끝 날짜가 없으면(전체 기간) 짧게 재사용한다", () => {
    expect(rangeStaleTime(undefined, NOW)).toBe(FRESH_STALE_MS);
  });

  it("오늘이 포함된 기간은 짧게 재사용한다", () => {
    expect(rangeStaleTime("2026-12-01", NOW)).toBe(FRESH_STALE_MS);
  });

  it("어제까지 끝난 기간은 길게 재사용한다", () => {
    expect(rangeStaleTime("2026-11-30", NOW)).toBe(PAST_STALE_MS);
  });

  it("KST 기준으로 오늘을 판단한다", () => {
    // 2026-11-30 23:30 UTC = 2026-12-01 08:30 KST
    const lateUtc = Date.UTC(2026, 10, 30, 23, 30, 0);
    expect(rangeStaleTime("2026-11-30", lateUtc)).toBe(PAST_STALE_MS);
  });
});

describe("monthStaleTime", () => {
  it("이번 달은 짧게, 지난 달은 길게 재사용한다", () => {
    expect(monthStaleTime("2026-12", NOW)).toBe(FRESH_STALE_MS);
    expect(monthStaleTime("2026-11", NOW)).toBe(PAST_STALE_MS);
  });
});

describe("adminQueryKeys", () => {
  it("빈 값과 undefined를 같은 키로 본다", () => {
    expect(adminQueryKeys.stats({})).toEqual(
      adminQueryKeys.stats({ code: "", from: undefined, to: "" }),
    );
  });

  it("오답 통계와 만족도는 서로 다른 키를 쓴다", () => {
    const params = { code: "abc", from: "2026-11-30", to: "2026-11-30" };
    expect(adminQueryKeys.stats(params)).not.toEqual(adminQueryKeys.survey(params));
  });
});
