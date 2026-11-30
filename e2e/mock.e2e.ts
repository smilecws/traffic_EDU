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
} from "./support/app";

/**
 * 모의고사 — 정답을 끝까지 공개하지 않고, 타이머가 돌고, 이탈하면 응시가 무효다.
 *
 * `ids=`로 2문제만 내보내 40문제를 끝까지 누르지 않고도 같은 경로를 지난다
 * (문제 수와 무관하게 mock 메타·합격 판정·전체 리뷰는 같은 코드다).
 */

const TWO = plainQuestions(2);
const mockPath = (license: string) =>
  `/quiz/play?mode=mock&license=${license}&ids=${idsParam(TWO)}`;

test("타이머가 보이고 40분에서 줄어든다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  await expect(page.getByText("모의고사", { exact: true })).toBeVisible();

  const timer = page.locator("main").getByText(/^\d{2}:\d{2}$/);
  await expect(timer).toBeVisible();
  const first = await timer.innerText();
  expect(first.startsWith("39:") || first === "40:00").toBeTruthy();

  // 2초 뒤에는 값이 달라져 있어야 한다(멈춘 타이머를 잡는다).
  await expect(timer).not.toHaveText(first, { timeout: 5000 });
});

test("문제마다 정답·해설을 공개하지 않는다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  const n = await currentNumber(page);
  const q = byNumber(n);

  // 즉시 채점 모드의 "제출" 버튼이 아예 없어야 한다.
  await expect(page.locator("main").getByRole("button", { name: "제출", exact: true })).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: "다음 문제" })).toBeVisible();

  await pickAnswer(page, "wrong");
  // 고른 뒤에도 해설이 열리지 않고, 보기 버튼이 잠기지 않는다.
  await expect(page.getByText("해설", { exact: true })).toHaveCount(0);
  await expect(page.getByText(q.explanation)).toHaveCount(0);
  for (const text of Object.values(q.choices)) {
    await expect(choice(page, text)).toBeEnabled();
  }
});

test("답을 고르지 않고도 다음 문제로 넘어갈 수 있다(미응답)", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  await expect(page.getByText("1 / 2")).toBeVisible();
  await page.locator("main").getByRole("button", { name: "다음 문제" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();
  await expect(
    page.locator("main").getByRole("button", { name: "제출하고 결과 보기" }),
  ).toBeVisible();
});

test("미응답은 오답으로 채워져 분모가 전체 문제 수가 된다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  // 1번만 맞히고 2번은 건너뛴다.
  await pickAnswer(page, "correct");
  await advance(page).click();
  await advance(page).click();

  await expect(page).toHaveURL(/\/result\//);
  // 분모가 1이 아니라 2여야 한다 — 미응답을 빼면 점수가 100%로 부풀어 오른다.
  await expect(page.getByText("총 2문제 중 1문제 정답")).toBeVisible();
  await expect(page.getByText("50%").first()).toBeVisible();
});

test("합격 기준을 넘기면 합격 배너가 뜬다", async ({ page }) => {
  await page.goto(mockPath("type2-normal")); // 합격 기준 60점
  for (let i = 0; i < 2; i++) {
    await pickAnswer(page, "correct");
    await advance(page).click();
  }
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("2종 보통 모의고사")).toBeVisible();
  await expect(page.getByText("합격", { exact: true })).toBeVisible();
  await expect(page.getByText("합격 기준 60점 / 내 점수 100점")).toBeVisible();
});

test("합격 기준에 못 미치면 불합격 배너가 뜬다", async ({ page }) => {
  await page.goto(mockPath("type1-normal")); // 합격 기준 70점
  await pickAnswer(page, "correct");
  await advance(page).click();
  await pickAnswer(page, "wrong");
  await advance(page).click();

  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("1종 보통 모의고사")).toBeVisible();
  await expect(page.getByText("불합격", { exact: true })).toBeVisible();
  await expect(page.getByText("합격 기준 70점 / 내 점수 50점")).toBeVisible();
});

test("결과에서는 맞힌 문제까지 전체를 해설과 함께 보여 준다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  const numbers: number[] = [];
  for (let i = 0; i < 2; i++) {
    numbers.push(await pickAnswer(page, i === 0 ? "correct" : "wrong"));
    await advance(page).click();
  }

  await expect(page.getByRole("heading", { name: "전체 문제 리뷰 2문제" })).toBeVisible();
  // 두 문제의 해설이 모두 있어야 한다 — 맞힌 문제의 해설을 볼 길이 사라지면 안 된다.
  for (const n of numbers) {
    await expect(page.getByText(byNumber(n).explanation)).toBeVisible();
  }
  await expect(page.getByText("해설", { exact: true })).toHaveCount(2);
  // 오답만 모아 주는 섹션은 쓰지 않는다.
  await expect(page.getByRole("heading", { name: /^오답 \d+문제$/ })).toHaveCount(0);
});

test("응시 기록이 모의고사 이력에 남는다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  for (let i = 0; i < 2; i++) {
    await pickAnswer(page, "correct");
    await advance(page).click();
  }
  await expect(page).toHaveURL(/\/result\//);

  await page.goto("/quiz/history");
  await expect(page.getByText("아직 응시한 모의고사가 없습니다.")).toHaveCount(0);
  await expect(page.getByText("2종 보통").first()).toBeVisible();
});

test("결과를 새로고침해도 이력이 두 번 쌓이지 않는다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  for (let i = 0; i < 2; i++) {
    await pickAnswer(page, "correct");
    await advance(page).click();
  }
  await expect(page).toHaveURL(/\/result\//);
  await page.reload();
  await expect(page.getByText("총 2문제 중 2문제 정답")).toBeVisible();

  await page.goto("/quiz/history");
  await expect(page.getByText("2종 보통")).toHaveCount(1);
});

test("풀이 중 ← 를 누르면 응시 무효를 확인하고, 취소하면 머문다", async ({ page }) => {
  await page.goto(mockPath("type2-normal"));
  await expect(page.getByText("1 / 2")).toBeVisible();

  // 1) 취소 — 화면에 남아야 한다.
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("모의고사를 종료하고 나갈까요?");
    await dialog.dismiss();
  });
  await page.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL(/\/quiz\/play/);
  await expect(page.getByText("1 / 2")).toBeVisible();

  // 2) 확인 — 허브로 나간다.
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL(/\/quiz$/);
});

test("브라우저 뒤로가기도 ← 와 같은 확인을 거친다", async ({ page }) => {
  await page.goto("/quiz");
  await page.goto(mockPath("type2-normal"));
  await expect(page.getByText("1 / 2")).toBeVisible();

  let asked = 0;
  page.on("dialog", async (dialog) => {
    asked++;
    await dialog.accept();
  });
  await page.goBack();
  await expect(page).toHaveURL(/\/quiz$/);
  expect(asked, "브라우저 뒤로가기에서도 확인을 물어야 한다").toBeGreaterThan(0);
});

test("채점이 끝난 뒤에는 결과에서 뒤로 가도 풀이 화면으로 돌아가지 않는다", async ({ page }) => {
  await page.goto("/quiz");
  await page.goto(mockPath("type2-normal"));
  for (let i = 0; i < 2; i++) {
    await pickAnswer(page, "correct");
    await advance(page).click();
  }
  await expect(page).toHaveURL(/\/result\//);

  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page).not.toHaveURL(/\/quiz\/play/);
});

test("남은 시간이 1분 이하가 되면 타이머를 붉게 표시한다", async ({ page }) => {
  // 40분을 실제로 기다릴 수 없으니 브라우저 시계를 조작한다.
  await page.clock.install();
  await page.goto(mockPath("type2-normal"));
  const timer = page.locator("main").getByText(/^\d{2}:\d{2}$/);
  await expect(timer).toBeVisible();
  // 특정 색 토큰 이름에 묶지 않는다 — 디자인이 바뀌면 이름이 바뀐다.
  // 보는 것은 "평소 색이 아니라 경고 색으로 변한다"는 사실이다.
  const calmClass = await timer.getAttribute("class");
  await expect(timer).not.toHaveClass(/text-(danger|red)/);

  await page.clock.fastForward("39:05");
  // 시계를 돌린 뒤에도 시간은 계속 흐르므로 정확한 잔여값을 못 박지 않는다.
  // 1분 미만(00:xx)이라는 사실과 경고 색으로 바뀌었다는 사실만 본다.
  await expect(timer).toHaveText(/^00:\d{2}$/);
  await expect(timer).toHaveClass(/text-(danger|red)/);
  await expect(timer).not.toHaveClass(calmClass!);
});

test("제한 시간이 끝나면 자동으로 채점되고 미응답은 오답이 된다", async ({ page }) => {
  await page.clock.install();
  await page.goto(mockPath("type2-normal"));
  await expect(page.getByText("1 / 2")).toBeVisible();

  // 1번만 답하고 넘긴 뒤, 2번을 풀지 않은 채 시간이 다 가게 둔다.
  await pickAnswer(page, "correct");
  await advance(page).click();
  await expect(page.getByText("2 / 2")).toBeVisible();

  await page.clock.fastForward("40:05");

  // 시간 초과도 정상 종료와 같은 경로로 채점돼야 한다 — 멈춰 있으면 응시가 날아간다.
  await expect(page).toHaveURL(/\/result\//);
  await expect(page.getByText("총 2문제 중 1문제 정답")).toBeVisible();
  await expect(page.getByText("불합격", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "전체 문제 리뷰 2문제" })).toBeVisible();
});
