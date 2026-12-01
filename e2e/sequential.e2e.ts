import {
  test,
  expect,
  advance,
  cardButton,
  categoryLabel,
  currentNumber,
  idsParam,
  pickAnswer,
  plainQuestions,
  submit,
} from "./support/app";

/** 문제 풀기 허브의 카드들 — 제목이 페이지 제목과 겹치므로 부제까지 묶어 집는다. */
const CARD = {
  category: /^문제 풀기 주제별/,
  sequential: /^순서대로 풀기 번호부터/,
} as const;

/**
 * 순서대로 풀기 / 주제별 출제 / 푼 문제 기록 — 문제 풀기 허브의 입력 검증과 분기.
 */

test.describe("순서대로 풀기", () => {
  test("범위를 벗어난 번호는 시작할 수 없다", async ({ page }) => {
    await page.goto("/quiz");
    await cardButton(page, CARD.sequential).click();

    const input = page.getByLabel("시작 문제 번호");
    const start = page.getByRole("button", { name: /부터 풀기|사이 번호/ });

    await expect(start).toHaveText("1번부터 풀기");

    await input.fill("0");
    await expect(start).toBeDisabled();
    await expect(start).toHaveText("1~1136 사이 번호");

    await input.fill("1137");
    await expect(start).toBeDisabled();

    await input.fill("1.5");
    await expect(start).toBeDisabled();

    await input.fill("1136");
    await expect(start).toBeEnabled();
    await expect(start).toHaveText("1136번부터 풀기");
  });

  test("입력한 번호부터 차례대로 출제된다", async ({ page }) => {
    await page.goto("/quiz");
    await cardButton(page, CARD.sequential).click();
    await page.getByLabel("시작 문제 번호").fill("1130");
    await page.getByRole("button", { name: "1130번부터 풀기" }).click();

    await expect(page).toHaveURL(/mode=sequential&start=1130/);
    // 1130~1136 = 7문제
    await expect(page.getByText("1 / 7")).toBeVisible();
    expect(await currentNumber(page)).toBe(1130);
  });

  test("건너뛰기로 채점 없이 다음 문제로 간다", async ({ page }) => {
    await page.goto("/quiz/play?mode=sequential&start=1134");
    await expect(page.getByText("1 / 3")).toBeVisible();
    expect(await currentNumber(page)).toBe(1134);

    await page.getByRole("button", { name: "건너뛰기" }).click();
    await expect(page.getByText("2 / 3")).toBeVisible();
    expect(await currentNumber(page)).toBe(1135);

    // 마지막 문제에서는 건너뛰기가 "결과 보기"로 바뀐다.
    await page.getByRole("button", { name: "건너뛰기" }).click();
    await expect(page.getByText("3 / 3")).toBeVisible();
    await expect(page.getByRole("button", { name: "결과 보기" })).toBeVisible();
  });

  test("건너뛴 문제는 채점 분모에 들어가지 않는다", async ({ page }) => {
    await page.goto("/quiz/play?mode=sequential&start=1135");
    await pickAnswer(page, "correct");
    await submit(page);
    await advance(page).click();
    // 마지막 문제는 건너뛴다.
    await page.getByRole("button", { name: "결과 보기" }).click();

    await expect(page).toHaveURL(/\/result\//);
    // 답한 1문제만 채점된다(모의고사와 달리 미응답을 오답으로 채우지 않는다).
    await expect(page.getByText("총 1문제 중 1문제 정답")).toBeVisible();
  });

  test("건너뛰기는 순서대로 풀기에만 있다", async ({ page }) => {
    await page.goto(`/quiz/play?ids=${idsParam(plainQuestions(2))}`);
    await expect(page.getByRole("button", { name: "건너뛰기" })).toHaveCount(0);
  });
});

test.describe("주제별 출제", () => {
  test("주제를 고르면 그 주제로 출제된다", async ({ page }) => {
    await page.goto("/quiz");
    await cardButton(page, CARD.category).click();
    await expect(page.getByText("문제 주제 선택")).toBeVisible();

    await cardButton(page, new RegExp("^" + categoryLabel("음주/약물/과로"))).click();
    await expect(page).toHaveURL(/mode=random&category=/);
    await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
  });

  test("전체를 고르면 주제 조건 없이 출제된다", async ({ page }) => {
    await page.goto("/quiz");
    await cardButton(page, CARD.category).click();
    await cardButton(page, /^전체 /).click();
    await expect(page).toHaveURL(/mode=random$/);
    await expect(page.getByText("1 / 40")).toBeVisible();
  });

  test("안 푼 문제 수가 주제 목록에 표시된다", async ({ page }) => {
    await page.goto("/quiz");
    await cardButton(page, CARD.category).click();
    // 아무것도 안 푼 상태라면 전체가 1136개여야 한다.
    await expect(page.getByText("안 푼 문제 1136개")).toBeVisible();
  });
});

test.describe("푼 문제 기록", () => {
  test("초기화하면 진도가 0으로 돌아가고 정답률은 남는다", async ({ page }) => {
    // 1문제를 맞혀 둔다.
    await page.goto(`/quiz/play?ids=${idsParam(plainQuestions(1))}`);
    await pickAnswer(page, "correct");
    await submit(page);
    await advance(page).click();
    await expect(page).toHaveURL(/\/result\//);

    await page.goto("/quiz");
    await expect(page.getByText("1/1136")).toBeVisible();
    await expect(page.getByText("100%")).toBeVisible();

    await cardButton(page, CARD.category).click();
    page.once("dialog", async (dialog) => {
      expect(dialog.message()).toContain("푼 문제 기록을 초기화할까요?");
      await dialog.accept();
    });
    await page.getByRole("button", { name: /푼 문제 기록 초기화/ }).click();

    // 진도만 0으로 돌아간다 — 정답률과 오답노트는 그대로라고 안내한다.
    await expect(page.getByText("0/1136")).toBeVisible();
    await expect(page.getByText("100%")).toBeVisible();
  });

  test("초기화를 취소하면 그대로 남는다", async ({ page }) => {
    await page.goto(`/quiz/play?ids=${idsParam(plainQuestions(1))}`);
    await pickAnswer(page, "correct");
    await submit(page);
    await advance(page).click();

    await page.goto("/quiz");
    await cardButton(page, CARD.category).click();
    page.once("dialog", (dialog) => void dialog.dismiss());
    await page.getByRole("button", { name: /푼 문제 기록 초기화/ }).click();

    await expect(page.getByText("1/1136")).toBeVisible();
  });
});
