import { describe, expect, it, vi } from "vitest";
import { resolveMinAttempts } from "../minAttempts.mjs";

/**
 * 임계값 파싱은 Top N과 분야 차트가 함께 쓴다. 한쪽만 고쳐져 갈라지는 것을
 * 막으려고 규칙을 한 군데 뒀으므로, 그 규칙을 여기서 고정한다.
 */
const OPTIONS = { fallback: 10, name: "MIN_ATTEMPTS" };

describe("resolveMinAttempts", () => {
  it("값이 없으면 기본값을 쓴다", () => {
    expect(resolveMinAttempts(undefined, OPTIONS)).toBe(10);
    expect(resolveMinAttempts(null, OPTIONS)).toBe(10);
    // 워크플로 입력을 비우면 빈 문자열로 들어온다 — "지정하지 않음"과 같게 다룬다.
    expect(resolveMinAttempts("", OPTIONS)).toBe(10);
  });

  it("1 이상의 정수 문자열은 그대로 쓴다", () => {
    expect(resolveMinAttempts("1", OPTIONS)).toBe(1);
    expect(resolveMinAttempts("3", OPTIONS)).toBe(3);
    expect(resolveMinAttempts("25", OPTIONS)).toBe(25);
  });

  it("0 이하는 기본값으로 되돌린다", () => {
    // 0을 허용하면 분모가 0인 항목이 들어와 오답률이 NaN이 된다.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveMinAttempts("0", OPTIONS)).toBe(10);
    expect(resolveMinAttempts("-5", OPTIONS)).toBe(10);
    warn.mockRestore();
  });

  it("정수가 아니거나 숫자가 아니면 기본값으로 되돌린다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveMinAttempts("2.5", OPTIONS)).toBe(10);
    expect(resolveMinAttempts("많이", OPTIONS)).toBe(10);
    expect(resolveMinAttempts("10개", OPTIONS)).toBe(10);
    warn.mockRestore();
  });

  it("되돌릴 때는 환경변수 이름을 넣어 경고한다", () => {
    // 워크플로 로그만 보고 어느 입력이 무시됐는지 알 수 있어야 한다.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    resolveMinAttempts("0", { fallback: 3, name: "CATEGORY_MIN_ATTEMPTS" });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("CATEGORY_MIN_ATTEMPTS"),
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("3"));
    warn.mockRestore();
  });

  it("기본값은 호출자가 정한다 — 두 자리의 기준이 다르다", () => {
    expect(resolveMinAttempts("", { fallback: 3, name: "x" })).toBe(3);
    expect(resolveMinAttempts("", { fallback: 10, name: "x" })).toBe(10);
  });
});
