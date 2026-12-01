import {
  test,
  expect,
  advance,
  byNumber,
  categoryLabel,
  idsParam,
  pickAnswer,
  plainQuestions,
  submit,
} from "./support/app";

/**
 * 통계 — 내 통계(localStorage)와 전체 통계(집계 JSON).
 *
 * 전체 통계의 집계 JSON 주소는 `NEXT_PUBLIC_AGGREGATE_URL`이다. 여기서는
 * 그 주소를 가로채 원하는 집계를 돌려주고, 404일 때의 안내까지 본다.
 */

const AGGREGATE_URL = "**/__e2e__/aggregates.json";

/** 가짜 집계를 돌려주도록 네트워크를 가로챈다. */
async function serveAggregate(
  page: import("@playwright/test").Page,
  body: unknown,
): Promise<void> {
  await page.route(AGGREGATE_URL, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    }),
  );
}

test.describe("내 통계", () => {
  test("아직 푼 문제가 없으면 안내만 보인다", async ({ page }) => {
    await page.goto("/stats");
    await expect(page.getByText(/아직 푼 문제가 없습니다/)).toBeVisible();
  });

  test("전체 학습 통계 입구가 맨 위에 있다", async ({ page }) => {
    await page.goto("/stats");
    await page.getByText("전체 학습 통계").first().click();
    await expect(page).toHaveURL(/\/stats\/global$/);
    await expect(page.getByRole("heading", { name: "전체 학습 통계" })).toBeVisible();
  });

  test("푼 결과가 누적 정답률과 주제별 오답률에 들어간다", async ({ page }) => {
    const two = plainQuestions(2);
    await page.goto(`/quiz/play?ids=${idsParam(two)}`);
    await pickAnswer(page, "correct");
    await submit(page);
    await advance(page).click();
    await pickAnswer(page, "wrong");
    await submit(page);
    await advance(page).click();
    await expect(page).toHaveURL(/\/result\//);

    await page.goto("/stats");
    await expect(page.getByText(/아직 푼 문제가 없습니다/)).toHaveCount(0);
    // 1문제 정답 / 2문제 시도 = 50%
    await expect(page.getByText("50%").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "주제별 오답률" })).toBeVisible();
    // 푼 문제가 속한 주제가 목록에 있어야 한다.
    const label = categoryLabel(byNumber(two[0].question_number).category);
    await expect(page.getByText(label).first()).toBeVisible();
    // 그 주제 줄에 시도 2회·정답률 50%가 찍혀야 한다.
    await expect(page.getByRole("listitem").filter({ hasText: label })).toContainText("50%");
  });

  test("한 주제를 3번 이상 풀면 약한 주제에 올라온다", async ({ page }) => {
    // 임계값이 3회다 — 그보다 적으면 표본이 모자라 순위가 뒤집힌다.
    const three = plainQuestions(3);
    const category = three[0].category;
    expect(
      three.every((q) => q.category === category),
      "같은 주제 문제 3개가 필요하다",
    ).toBeTruthy();

    await page.goto(`/quiz/play?ids=${idsParam(three)}`);
    for (let i = 0; i < 3; i++) {
      await pickAnswer(page, "wrong");
      await submit(page);
      await advance(page).click();
    }
    await expect(page).toHaveURL(/\/result\//);

    await page.goto("/stats");
    await expect(page.getByRole("heading", { name: "약한 주제" })).toBeVisible();
    const label = categoryLabel(category);
    await expect(
      page.getByRole("listitem").filter({ hasText: label }).first(),
    ).toContainText("0%");
  });

  test("3번 미만이면 약한 주제에 올라오지 않는다", async ({ page }) => {
    const one = plainQuestions(1);
    await page.goto(`/quiz/play?ids=${idsParam(one)}`);
    await pickAnswer(page, "wrong");
    await submit(page);
    await advance(page).click();

    await page.goto("/stats");
    await expect(page.getByRole("heading", { name: "주제별 오답률" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "약한 주제" })).toHaveCount(0);
  });
});

test.describe("전체 통계", () => {
  const plain = plainQuestions(3);

  const aggregate = {
    updatedAt: "2026-11-30T00:00:00.000Z",
    totalSessions: 1200,
    minAttempts: 5,
    categoryMinAttempts: 30,
    categories: [
      { category: "음주/약물/과로", attempts: 400, wrong: 260, wrongRate: 0.65 },
      { category: "신호/교차로", attempts: 900, wrong: 270, wrongRate: 0.3 },
      { category: "속도/과속", attempts: 500, wrong: 55, wrongRate: 0.11 },
    ],
    top: plain.map((q, i) => ({
      questionId: String(q.question_number),
      attempts: 100,
      wrong: 90 - i * 10,
      wrongRate: (90 - i * 10) / 100,
    })),
  };

  test("주제별 오답률이 높은 순으로 그려진다", async ({ page }) => {
    await serveAggregate(page, aggregate);
    await page.goto("/stats/global");

    await expect(page.getByRole("heading", { name: "주제별 오답률" })).toBeVisible();
    // 막대는 role=img + aria-label로 수치를 읽을 수 있어야 한다.
    await expect(
      page.getByRole("img", { name: `${categoryLabel("음주/약물/과로")} 오답률 65퍼센트` }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: `${categoryLabel("신호/교차로")} 오답률 30퍼센트` }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: `${categoryLabel("속도/과속")} 오답률 11퍼센트` }),
    ).toBeVisible();

    // 막대 아래 응답 수는 그대로 읽힌다.
    // (기준 응답 수 각주는 a4cd942에서 화면을 가볍게 하려고 뺐다 — 집계가
    //  비었을 때의 안내에만 남아 있고, 아래 "집계가 아직 없으면" 테스트가 본다.)
    await expect(page.getByText("응답 400회 중 260회 오답")).toBeVisible();
  });

  test("오답률 높은 문제 Top 목록이 문제 본문과 함께 나온다", async ({ page }) => {
    await serveAggregate(page, aggregate);
    await page.goto("/stats/global");

    await expect(
      page.getByRole("heading", { name: "오답률 높은 문제 Top 50" }),
    ).toBeVisible();
    await expect(page.getByText("아직 집계된 데이터가 없습니다.")).toHaveCount(0);
    // 집계에 담은 문제의 본문이 조인돼 보여야 한다.
    await expect(page.getByText(plain[0].question).first()).toBeVisible();
  });

  test("목록에서 문제를 펼치면 보기와 해설이 보인다", async ({ page }) => {
    await serveAggregate(page, aggregate);
    await page.goto("/stats/global");

    await page.getByText(plain[0].question).first().click();
    // 펼치면 보기가 먼저 나오고, 해설은 "정답 확인"을 눌러야 열린다.
    const firstChoice = Object.values(plain[0].choices)[0];
    await expect(page.getByRole("button", { name: firstChoice, exact: true })).toBeVisible();
    await expect(page.getByText(plain[0].explanation)).toHaveCount(0);

    await page.getByRole("button", { name: "정답 확인" }).click();
    await expect(page.getByText(plain[0].explanation)).toBeVisible();
  });

  test("펼친 문제에서 즐겨찾기를 걸면 즐겨찾기 목록에 남는다", async ({ page }) => {
    await serveAggregate(page, aggregate);
    await page.goto("/stats/global");

    await page.getByText(plain[0].question).first().click();
    await page.getByRole("button", { name: `${plain[0].question_number}번 즐겨찾기 추가` }).click();

    await page.goto("/favorites");
    await expect(
      page.getByText(`${plain[0].question_number}번`, { exact: true }),
    ).toBeVisible();
  });

  test("집계가 아직 없으면 에러가 아니라 안내로 처리한다", async ({ page }) => {
    await page.route(AGGREGATE_URL, (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto("/stats/global");

    await expect(page.getByText("아직 집계된 데이터가 없습니다.")).toBeVisible();
    await expect(
      page.getByText(/아직 주제별로 보여 줄 만큼 응답이 모이지 않았습니다/),
    ).toBeVisible();
  });

  test("주제 집계가 없는 옛 집계도 깨지지 않는다", async ({ page }) => {
    // categories 필드를 넣기 전에 발행된 집계 — Top 목록은 그대로 보여야 한다.
    await serveAggregate(page, {
      updatedAt: "2026-01-01T00:00:00.000Z",
      top: [
        {
          questionId: String(plain[0].question_number),
          attempts: 50,
          wrong: 40,
          wrongRate: 0.8,
        },
      ],
    });
    await page.goto("/stats/global");

    await expect(
      page.getByText(/아직 주제별로 보여 줄 만큼 응답이 모이지 않았습니다/),
    ).toBeVisible();
    await expect(page.getByText(plain[0].question).first()).toBeVisible();
  });

  test("집계 응답이 망가져 있어도 화면이 죽지 않는다", async ({ page }) => {
    await page.route(AGGREGATE_URL, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ updatedAt: "x", top: "배열이 아니다" }),
      }),
    );
    await page.goto("/stats/global");

    await expect(page.getByRole("heading", { name: "전체 학습 통계" })).toBeVisible();
    await expect(page.getByText("아직 집계된 데이터가 없습니다.")).toBeVisible();
  });
});
