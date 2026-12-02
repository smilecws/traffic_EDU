import { toKstDateString, toKstMonthString } from "@/lib/utils/kstDate";

/**
 * 관리자 조회(달력·오답 통계·만족도)의 브라우저 캐시 정책.
 *
 * 세 조회는 모두 서버에서 Firestore 문서를 **범위 전체** 읽는다(읽기 과금 =
 * 문서 수). 같은 조회를 다시 할 때 브라우저에 받아 둔 결과를 쓰면 그만큼
 * 읽기가 줄어든다.
 *
 * - **오늘이 포함된 조회**(이번 달 달력, 오늘까지의 기간, 전체 기간)는 교육
 *   중에 응답이 계속 쌓이므로 짧게만 재사용한다.
 * - **이미 지난 기간**은 삭제 외에는 바뀌지 않으므로 길게 재사용한다. 삭제
 *   화면은 삭제 직후 캐시를 무효화한다(`invalidateAdminQueries`).
 * - 캐시는 이 탭의 메모리에만 있다. 새로고침하면 비워진다.
 */

/** 오늘이 포함된 조회를 재사용하는 시간. */
export const FRESH_STALE_MS = 60 * 1000; // 1분

/** 지난 기간 조회를 재사용하는 시간. */
export const PAST_STALE_MS = 30 * 60 * 1000; // 30분

/** 화면에서 안 쓰는 캐시를 메모리에 남겨 두는 시간. */
export const ADMIN_GC_MS = 30 * 60 * 1000; // 30분

/** 관리자 조회 캐시 전체의 접두 키 — 무효화·로그아웃 정리에 쓴다. */
export const ADMIN_QUERY_ROOT = ["admin"] as const;

export const adminQueryKeys = {
  calendar: (month: string) => [...ADMIN_QUERY_ROOT, "calendar", month] as const,
  stats: (params: { code?: string; from?: string; to?: string }) =>
    [...ADMIN_QUERY_ROOT, "stats", normalizeParams(params)] as const,
  survey: (params: { code?: string; from?: string; to?: string }) =>
    [...ADMIN_QUERY_ROOT, "survey", normalizeParams(params)] as const,
};

/** 키에 들어가는 조건을 고정된 모양으로 — 빈 값과 undefined를 같게 본다. */
function normalizeParams(params: { code?: string; from?: string; to?: string }) {
  return {
    code: params.code || null,
    from: params.from || null,
    to: params.to || null,
  };
}

/**
 * 기간 조회의 재사용 시간. 끝 날짜가 없으면(전체 기간) 오늘이 포함된 것으로 본다.
 * `yyyy-MM-dd` 문자열은 사전순 비교가 곧 날짜 비교다.
 */
export function rangeStaleTime(to: string | undefined, now: number = Date.now()): number {
  if (!to) return FRESH_STALE_MS;
  return to < toKstDateString(now) ? PAST_STALE_MS : FRESH_STALE_MS;
}

/** 달력(월 단위)의 재사용 시간. 지난 달만 길게 잡는다. */
export function monthStaleTime(month: string, now: number = Date.now()): number {
  return month < toKstMonthString(now) ? PAST_STALE_MS : FRESH_STALE_MS;
}
