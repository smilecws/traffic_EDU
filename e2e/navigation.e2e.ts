import { test, expect } from "./support/app";

/**
 * 모든 화면이 열리는지, 홈에서 각 화면으로 가는 길이 실제로 이어지는지.
 *
 * 단위 테스트는 컴포넌트를 따로 띄우므로 "라우팅이 끊겼다"를 못 잡는다.
 * 여기서는 눌러서 이동한다.
 */

test.describe("화면 진입", () => {
  const screens: Array<[string, string]> = [
    ["/", "도로교통법"],
    ["/quiz", "문제 풀기"],
    ["/study", "학습하기"],
    ["/guide/exam-order", "면허시험"],
    ["/guide/prep", "준비물"],
    ["/privacy", "개인정보"],
    ["/notes", "오답노트"],
    ["/favorites", "즐겨찾기"],
    ["/stats", "내 학습 통계"],
    ["/stats/global", "전체 학습 통계"],
    ["/quiz/history", "모의고사 이력"],
    ["/survey", "교육 만족도 조사"],
    ["/admin", "관리자 페이지"],
  ];

  for (const [path, heading] of screens) {
    test(`${path} 가 열린다`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status(), `${path} 가 HTTP 오류를 냈다`).toBeLessThan(400);
      await expect(page.getByRole("heading", { name: new RegExp(heading) }).first()).toBeVisible();
    });
  }
});

test.describe("홈 네비게이션", () => {
  test("기능 카드 4개가 각자의 화면으로 이어진다", async ({ page }) => {
    const routes: Array<[string, RegExp, string]> = [
      ["학습하기", /\/study$/, "학습하기"],
      ["문제 풀기", /\/quiz$/, "문제 풀기"],
      ["면허시험 순서", /\/guide\/exam-order$/, "면허시험"],
      ["준비물 가이드", /\/guide\/prep$/, "준비물"],
    ];

    for (const [card, urlPattern, heading] of routes) {
      await page.goto("/");
      await page.getByText(card, { exact: true }).click();
      await expect(page).toHaveURL(urlPattern);
      await expect(page.getByRole("heading", { name: new RegExp(heading) }).first()).toBeVisible();
    }
  });

  test("일반 진입에는 교육 회차 카드(지정 출제·설문)가 없다", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("이번 교육 문제")).toHaveCount(0);
    await expect(page.getByText("교육 만족도 조사")).toHaveCount(0);
  });

  test("⋮ 설정에서 개인정보처리방침으로 간다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "더보기" }).click();
    await expect(page.getByText("설정", { exact: true })).toBeVisible();
    await page.getByText("개인정보처리방침").click();
    await expect(page).toHaveURL(/\/privacy$/);
  });

  test("회차 코드 없이 /survey 로 바로 가면 참여할 설문이 없다고 알려 준다", async ({ page }) => {
    await page.goto("/survey");
    await expect(
      page.getByText("지금은 참여할 수 있는 만족도 조사가 없습니다."),
    ).toBeVisible();
  });
});

test.describe("← 뒤로 가기", () => {
  test("QR/링크로 바로 들어온 하위 화면의 ←는 사이트 밖으로 나가지 않는다", async ({ page }) => {
    // 앱 안에 돌아갈 기록이 없는 상태(직접 진입)에서 ←를 누른다.
    await page.goto("/quiz/history");
    await page.getByRole("button", { name: "뒤로 가기" }).click();
    // parentHref("/quiz")로 가야 한다 — about:blank 나 외부로 나가면 실패.
    await expect(page).toHaveURL(/\/quiz$/);
  });

  test("앱 안에서 넘어온 화면의 ←는 왔던 화면으로 돌아간다", async ({ page }) => {
    await page.goto("/quiz");
    await page.getByText("모의고사 이력", { exact: true }).click();
    await expect(page).toHaveURL(/\/quiz\/history$/);
    await page.getByRole("button", { name: "뒤로 가기" }).click();
    await expect(page).toHaveURL(/\/quiz$/);
  });
});

test.describe("빈 상태", () => {
  test("오답노트가 비어 있으면 안내와 시작 버튼이 보인다", async ({ page }) => {
    await page.goto("/notes");
    await expect(page.getByText(/아직 오답노트에 담긴 문제가 없습니다/)).toBeVisible();
    await expect(page.getByRole("button", { name: "퀴즈 시작" })).toBeVisible();
  });

  test("즐겨찾기가 비어 있으면 안내가 보인다", async ({ page }) => {
    await page.goto("/favorites");
    await expect(page.getByText(/아직 즐겨찾기한 문제가 없습니다/)).toBeVisible();
  });

  test("모의고사 이력이 비어 있으면 안내가 보인다", async ({ page }) => {
    await page.goto("/quiz/history");
    await expect(page.getByText("아직 응시한 모의고사가 없습니다.")).toBeVisible();
  });

  test("오답 모드로 바로 들어가면 빈 안내가 뜨고 채점으로 넘어가지 않는다", async ({ page }) => {
    await page.goto("/quiz/play?mode=wrong");
    await expect(page.getByText("오답노트가 비어 있습니다")).toBeVisible();
    await expect(page.getByRole("button", { name: "문제 풀기로 돌아가기" })).toBeVisible();
    // 결과 화면으로 튀지 않아야 한다.
    await expect(page).toHaveURL(/\/quiz\/play/);
  });

  test("즐겨찾기 모드로 바로 들어가면 빈 안내가 뜬다", async ({ page }) => {
    await page.goto("/quiz/play?mode=favorite");
    await expect(page.getByText("즐겨찾기한 문제가 없습니다")).toBeVisible();
  });

  test("지정 출제 없이 assigned 모드로 들어가면 QR 재촬영을 안내한다", async ({ page }) => {
    await page.goto("/quiz/play?mode=assigned");
    await expect(page.getByText("지정된 문제를 찾을 수 없습니다")).toBeVisible();
    await expect(page.getByText(/교육장 QR을 다시 찍어/)).toBeVisible();
  });
});
