import {
  test,
  expect,
  advance,
  byNumber,
  choice,
  currentNumber,
  idsParam,
  pickAnswer,
  plainQuestions,
  submit,
} from "./support/app";

/**
 * 즉시 채점 모드(문제 풀기·순서대로) — 한 문제씩 제출하고 바로 정답·해설을 본다.
 *
 * `ids=` 로 문제를 못박아 3문제짜리 세션을 만든다. 40문제 랜덤으로는 어떤
 * 문제가 나올지 알 수 없어 "정답을 알고 누르는" 검증을 할 수 없다.
 */

const THREE = plainQuestions(3);
const PATH = `/quiz/play?ids=${idsParam(THREE)}`;

test("선택 없이는 제출할 수 없다", async ({ page }) => {
  await page.goto(PATH);
  const button = page.locator("main").getByRole("button", { name: "제출", exact: true });
  await expect(button).toBeDisabled();
  await pickAnswer(page, "correct");
  await expect(button).toBeEnabled();
});

test("정답을 고르면 해설이 열리고 다음으로 넘어간다", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByText("1 / 3")).toBeVisible();

  const n = await pickAnswer(page, "correct");
  await submit(page);

  // 해설은 제출 후에만 보인다.
  await expect(page.getByText("해설", { exact: true })).toBeVisible();
  await expect(page.getByText(byNumber(n).explanation)).toBeVisible();

  await advance(page).click();
  await expect(page.getByText("2 / 3")).toBeVisible();
  // 다음 문제에서는 해설이 다시 닫혀 있어야 한다.
  await expect(page.getByText("해설", { exact: true })).toHaveCount(0);
});

test("제출한 뒤에는 선택을 바꿀 수 없다", async ({ page }) => {
  await page.goto(PATH);
  const n = await currentNumber(page);
  const q = byNumber(n);
  const wrongText = Object.entries(q.choices).find(
    ([key]) => !q.answers.includes(Number(key)),
  )![1];

  await pickAnswer(page, "correct");
  await submit(page);

  // 제출 후 모든 보기 버튼이 비활성이어야 한다.
  for (const text of Object.values(q.choices)) {
    await expect(choice(page, text)).toBeDisabled();
  }
  // 눌러도 선택 상태가 바뀌지 않는다.
  await expect(choice(page, wrongText)).toHaveAttribute("aria-pressed", "false");
});

test("복수 정답 문제는 하나만 고르면 오답이다", async ({ page }) => {
  const multi = plainQuestions(1, "multi")[0];
  await page.goto(`/quiz/play?ids=${multi.question_number}`);

  // "정답 N개" 안내가 보여야 한다.
  await expect(page.getByText(`정답 ${multi.answers.length}개`)).toBeVisible();

  const onlyOne = multi.choices[String(multi.answers[0])];
  await choice(page, onlyOne).click();
  await submit(page);
  await advance(page).click();

  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("총 1문제 중 0문제 정답")).toBeVisible();
});

test("복수 정답을 모두 고르면 정답이다", async ({ page }) => {
  const multi = plainQuestions(1, "multi")[0];
  await page.goto(`/quiz/play?ids=${multi.question_number}`);
  await pickAnswer(page, "correct");
  await submit(page);
  await advance(page).click();

  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("총 1문제 중 1문제 정답")).toBeVisible();
  await expect(page.getByText("틀린 문제가 없습니다. 완벽합니다!")).toBeVisible();
});

test("3문제를 풀면 결과에 점수와 오답만 모인다", async ({ page }) => {
  await page.goto(PATH);

  const wrongNumbers: number[] = [];
  for (let i = 0; i < 3; i++) {
    // 가운데 문제만 일부러 틀린다.
    const mode = i === 1 ? "wrong" : "correct";
    const n = await pickAnswer(page, mode);
    if (mode === "wrong") wrongNumbers.push(n);
    await submit(page);
    await advance(page).click();
  }

  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("총 3문제 중 2문제 정답")).toBeVisible();
  await expect(page.getByRole("heading", { name: "오답 1문제" })).toBeVisible();
  // 틀린 그 문제만 들어 있어야 한다.
  await expect(page.getByText(`${wrongNumbers[0]}번`, { exact: true })).toBeVisible();
  await expect(page.getByText("내 답")).toBeVisible();
  await expect(page.getByText("정답", { exact: true })).toBeVisible();
});

test("틀린 문제가 오답노트에 쌓이고 거기서 다시 풀 수 있다", async ({ page }) => {
  await page.goto(PATH);
  const wrongNumber = await pickAnswer(page, "wrong");
  await submit(page);
  await advance(page).click();

  await page.goto("/notes");
  await expect(page.getByText(/아직 오답노트에 담긴 문제가 없습니다/)).toHaveCount(0);
  await expect(page.getByText(`${wrongNumber}번`, { exact: true })).toBeVisible();

  // 오답노트 모드로 다시 풀면 그 문제가 나와야 한다.
  await page.getByRole("button", { name: /오답.*다시 풀기|다시 풀기/ }).first().click();
  await expect(page).toHaveURL(/\/quiz\/play/);
  expect(await currentNumber(page)).toBe(wrongNumber);
});

test("맞힌 문제는 오답노트에 들어가지 않는다", async ({ page }) => {
  await page.goto(PATH);
  await pickAnswer(page, "correct");
  await submit(page);
  await advance(page).click();

  await page.goto("/notes");
  await expect(page.getByText(/아직 오답노트에 담긴 문제가 없습니다/)).toBeVisible();
});

test("즐겨찾기한 문제가 즐겨찾기 목록에 남는다", async ({ page }) => {
  await page.goto(PATH);
  const n = await currentNumber(page);

  const star = page.getByRole("button", { name: "즐겨찾기 추가" });
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await star.click();
  await expect(page.getByRole("button", { name: "즐겨찾기 해제" })).toBeVisible();

  await page.goto("/favorites");
  await expect(page.getByText(`${n}번`, { exact: true })).toBeVisible();

  // 즐겨찾기 모드로 풀면 그 문제가 나온다.
  await page.goto("/quiz/play?mode=favorite");
  expect(await currentNumber(page)).toBe(n);
});

test("즐겨찾기를 해제하면 목록에서 빠진다", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("button", { name: "즐겨찾기 추가" }).click();
  await page.getByRole("button", { name: "즐겨찾기 해제" }).click();

  await page.goto("/favorites");
  await expect(page.getByText(/아직 즐겨찾기한 문제가 없습니다/)).toBeVisible();
});

test("푼 문제는 진도와 정답률에 반영된다", async ({ page }) => {
  await page.goto(PATH);
  for (let i = 0; i < 2; i++) {
    await pickAnswer(page, i === 0 ? "correct" : "wrong");
    await submit(page);
    await advance(page).click();
  }

  await page.goto("/quiz");
  // 2문제를 풀었으니 진도 2, 정답률 50%.
  await expect(page.getByText("2/1136")).toBeVisible();
  await expect(page.getByText("50%")).toBeVisible();
});

test("풀이 도중 ← 로 나가도 확인을 묻지 않고 허브로 돌아간다(모의고사 아님)", async ({ page }) => {
  await page.goto(PATH);
  let dialogs = 0;
  page.on("dialog", (d) => {
    dialogs++;
    void d.accept();
  });
  await page.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  expect(dialogs, "연습 모드에서는 이탈 확인을 묻지 않아야 한다").toBe(0);
});
