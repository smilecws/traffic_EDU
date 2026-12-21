import {
  test,
  expect,
  adminPassword,
  advance,
  byNumber,
  choice,
  currentNumber,
  deleteSession,
  issueSession,
  kstToday,
  plainQuestions,
} from "./support/app";

/**
 * 교육생이 교육장 QR로 들어와서 끝까지 가는 길 — 지정 출제와 만족도 조사.
 *
 * Firestore 에뮬레이터가 떠 있어야 한다. 회차 등록부·설문 응답·답안 로그가
 * 전부 Firestore에 있고, 브라우저가 답안 로그를 **직접** 쓰기 때문에
 * `firestore.rules`까지 이 경로에서 함께 검증된다.
 */

const PICKS = plainQuestions(3);
const PICK_IDS = PICKS.map((q) => String(q.question_number));

test.describe("지정 출제", () => {
  test("QR로 들어오면 홈 맨 위에 이번 교육 문제가 생긴다", async ({ page, request }) => {
    const session = await issueSession(request, {
      branch: "E2E 지정반",
      survey: false,
      picks: PICK_IDS,
    });

    try {
      await page.goto(`/?g=${session.code}`);
      const card = page.getByText("이번 교육 문제");
      await expect(card).toBeVisible();
      await expect(page.getByText("3문제 · 교수자가 지정한 문제입니다")).toBeVisible();
      // 설문을 켜지 않은 회차라 설문 입구는 없어야 한다.
      await expect(page.getByText("교육 만족도 조사")).toHaveCount(0);

      await card.click();
      await expect(page).toHaveURL(/mode=assigned/);
      await expect(page.getByText("1 / 3")).toBeVisible();
      // 교수자가 지정한 그 문제들만 나와야 한다.
      expect(PICK_IDS).toContain(String(await currentNumber(page)));
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("지정 출제는 푸는 동안 정답을 공개하지 않는다", async ({ page, request }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });

    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();
      await expect(page.getByText("1 / 3")).toBeVisible();

      const n = await currentNumber(page);
      const q = byNumber(n);
      // 즉시 채점의 "제출"이 없고, 고른 뒤에도 해설이 열리지 않는다.
      await expect(page.locator("main").getByRole("button", { name: "제출", exact: true })).toHaveCount(0);
      await choice(page, Object.values(q.choices)[0]).click();
      await expect(page.getByText("해설", { exact: true })).toHaveCount(0);
      await expect(page.getByText(q.explanation)).toHaveCount(0);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("끝내면 결과에서 전체 문제를 해설과 함께 돌려 본다", async ({ page, request }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });

    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();

      for (let i = 0; i < 3; i++) {
        await page.locator("main").getByText(/^\d+번$/).first().waitFor();
        const n = await currentNumber(page);
        const q = byNumber(n);
        // 1번째만 맞히고 나머지는 틀린다.
        const picks =
          i === 0
            ? q.answers.map((id) => q.choices[String(id)])
            : [
                Object.entries(q.choices).find(
                  ([key]) => !q.answers.includes(Number(key)),
                )![1],
              ];
        for (const text of picks) await choice(page, text).click();
        await advance(page).click();
      }

      await expect(page).toHaveURL(/\/result\//);
      await expect(page.getByText("총 3문제 중 1문제 정답")).toBeVisible();
      await expect(page.getByRole("heading", { name: "전체 문제 리뷰 3문제" })).toBeVisible();
      await expect(page.getByText("해설", { exact: true })).toHaveCount(3);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("풀이 결과가 그 회차의 오답 통계로 모인다", async ({ page, request }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });

    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();

      const answered: Array<{ n: number; correct: boolean }> = [];
      for (let i = 0; i < 3; i++) {
        await page.locator("main").getByText(/^\d+번$/).first().waitFor();
        const n = await currentNumber(page);
        const q = byNumber(n);
        const correct = i === 0;
        const picks = correct
          ? q.answers.map((id) => q.choices[String(id)])
          : [
              Object.entries(q.choices).find(
                ([key]) => !q.answers.includes(Number(key)),
              )![1],
            ];
        for (const text of picks) await choice(page, text).click();
        await advance(page).click();
        answered.push({ n, correct });
      }
      await expect(page).toHaveURL(/\/result\//);

      // 브라우저가 Firestore에 직접 쓴다(보안 규칙 통과 여부까지 여기서 걸린다).
      // 쓰기가 비동기라 관리자 조회가 보일 때까지 기다린다.
      const today = kstToday();
      await request.post("/api/admin/session", { data: { password: adminPassword() } });
      await expect
        .poll(
          async () => {
            const res = await request.get(
              `/api/admin/stats?code=${session.code}&from=${today}&to=${today}`,
            );
            const json = (await res.json()) as { sessions?: number };
            return json.sessions ?? 0;
          },
          {
            message: "교육생 풀이가 회차 답안 로그로 들어오지 않았다",
            timeout: 20_000,
          },
        )
        .toBe(1);

      const res = await request.get(
        `/api/admin/stats?code=${session.code}&from=${today}&to=${today}`,
      );
      const json = (await res.json()) as {
        counts: Array<{ questionId: string; attempts: number; wrong: number }>;
      };
      // 지정한 3문제가 모두 시도 1회로 잡히고, 틀린 2문제만 오답 1회여야 한다.
      expect(json.counts.map((c) => c.questionId).sort()).toEqual([...PICK_IDS].sort());
      for (const { n, correct } of answered) {
        const entry = json.counts.find((c) => c.questionId === String(n))!;
        expect(entry.attempts, `${n}번 시도 수`).toBe(1);
        expect(entry.wrong, `${n}번 오답 수`).toBe(correct ? 0 : 1);
      }
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("없는 회차 코드로 들어오면 아무 카드도 생기지 않는다", async ({ page }) => {
    await page.goto("/?g=no-such-session-99");
    await expect(page.getByText("이번 교육 문제")).toHaveCount(0);
    await expect(page.getByText("교육 만족도 조사")).toHaveCount(0);
  });

  test("지정 출제를 끈 회차로 들어오면 이번 교육 문제가 없다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "지정 없음", survey: false });
    try {
      await page.goto(`/?g=${session.code}`);
      await expect(page.getByRole("heading", { name: "도로교통법" })).toBeVisible();
      await expect(page.getByText("이번 교육 문제")).toHaveCount(0);
    } finally {
      await deleteSession(request, session.code);
    }
  });
});

test.describe("만족도 조사", () => {
  test("설문을 켠 회차로 들어와 응답하면 입구가 응답 완료로 바뀐다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "E2E 설문반", survey: true });

    try {
      await page.goto(`/?g=${session.code}`);
      const entry = page.getByText("교육 만족도 조사");
      await expect(entry).toBeVisible();
      await expect(page.getByText("여섯 문항 · 1분이면 끝납니다")).toBeVisible();

      await entry.click();
      await expect(page).toHaveURL(/\/survey$/);

      const submitButton = page.getByRole("button", { name: /제출하기|제출 중/ });
      await expect(submitButton).toBeDisabled();
      await expect(
        page.getByText("4번(선택)을 뺀 모든 문항에 답하면 제출할 수 있습니다."),
      ).toBeVisible();

      // 4번(재취득 예정자만)은 비워 둔다 — 선택 문항이라 제출을 막지 않아야 한다.
      for (const [name, score] of [
        ["ease", 5],
        ["recall", 4],
        ["law", 5],
        ["reuse", 4],
      ] as const) {
        await page.locator(`input[name="${name}"][value="${score}"]`).check({ force: true });
      }
      // 추가문항(이용 빈도)을 고르기 전에는 제출할 수 없다.
      await expect(submitButton).toBeDisabled();
      await page.locator('input[name="frequency"][value="2"]').check({ force: true });
      await page.getByPlaceholder("예: 실습 시간이 조금 더 길면 좋겠습니다").fill("E2E 의견");

      await expect(submitButton).toBeEnabled();
      await submitButton.click();
      await expect(page.getByText("응답이 제출되었습니다")).toBeVisible();

      // 홈으로 돌아오면 입구가 남아 있지만 비활성 안내로 바뀐다.
      await page.getByRole("button", { name: "홈으로" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByText("이미 조사에 응답하셨습니다")).toBeVisible();

      // 주소로 직접 들어가도 다시 응답할 수 없다.
      await page.goto("/survey");
      await expect(page.getByText(/이미 조사에 응답하셨습니다/)).toBeVisible();
      await expect(page.getByRole("button", { name: "제출하기" })).toHaveCount(0);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("응답이 관리자 집계에 들어간다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "E2E 집계", survey: true });

    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("교육 만족도 조사").click();
      for (const [name, score] of [
        ["ease", 4],
        ["recall", 4],
        ["law", 3],
        ["relicense", 5],
        ["reuse", 4],
      ] as const) {
        await page.locator(`input[name="${name}"][value="${score}"]`).check({ force: true });
      }
      await page.locator('input[name="frequency"][value="4"]').check({ force: true });
      await page.getByRole("button", { name: "제출하기" }).click();
      await expect(page.getByText("응답이 제출되었습니다")).toBeVisible();

      const today = kstToday();
      await request.post("/api/admin/session", { data: { password: adminPassword() } });
      const res = await request.get(
        `/api/admin/survey?code=${session.code}&from=${today}&to=${today}`,
      );
      const json = (await res.json()) as {
        responses: number;
        distributions: Record<string, number[]>;
        frequency: number[];
      };
      expect(json.responses).toBe(1);
      // 인덱스 0이 1점 — ease 4점이면 네 번째 칸.
      expect(json.distributions.ease).toEqual([0, 0, 0, 1, 0]);
      expect(json.distributions.law).toEqual([0, 0, 1, 0, 0]);
      expect(json.distributions.relicense).toEqual([0, 0, 0, 0, 1]);
      // 4번 보기(필요한 경우에만).
      expect(json.frequency).toEqual([0, 0, 0, 1, 0]);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("설문을 끈 회차로 들어오면 설문 입구가 없다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "설문 없음", survey: false });
    try {
      await page.goto(`/?g=${session.code}`);
      await expect(page.getByRole("heading", { name: "도로교통법" })).toBeVisible();
      await expect(page.getByText("교육 만족도 조사")).toHaveCount(0);
      // 주소로 직접 들어가도 열리지 않는다.
      await page.goto("/survey");
      await expect(
        page.getByText("지금은 참여할 수 있는 만족도 조사가 없습니다."),
      ).toBeVisible();
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("삭제된 회차로는 설문이 열리지 않는다", async ({ page, request }) => {
    const session = await issueSession(request, { survey: true });
    await deleteSession(request, session.code);

    await page.goto(`/?g=${session.code}`);
    await expect(page.getByRole("heading", { name: "도로교통법" })).toBeVisible();
    await expect(page.getByText("교육 만족도 조사")).toHaveCount(0);
  });
});

test.describe("중간 이탈 집계", () => {
  /** 지정 출제(즉시 채점 없음)에서 현재 문제에 정답을 고르고 다음으로 넘긴다. */
  async function answerAndAdvance(page: import("@playwright/test").Page) {
    await page.locator("main").getByText(/^\d+번$/).first().waitFor();
    const n = await currentNumber(page);
    const q = byNumber(n);
    for (const id of q.answers) await choice(page, q.choices[String(id)]).click();
    await advance(page).click();
    return n;
  }

  /** 그 회차의 답안 로그가 기대한 건수가 될 때까지 기다린다. */
  async function pollSessions(
    request: import("@playwright/test").APIRequestContext,
    code: string,
    expected: number,
  ) {
    await request.post("/api/admin/session", { data: { password: adminPassword() } });
    const today = kstToday();
    await expect
      .poll(
        async () => {
          const res = await request.get(
            `/api/admin/stats?code=${code}&from=${today}&to=${today}`,
          );
          return ((await res.json()) as { sessions?: number }).sessions ?? 0;
        },
        { message: "중간 이탈 집계가 들어오지 않았다", timeout: 20_000 },
      )
      .toBe(expected);
    const res = await request.get(
      `/api/admin/stats?code=${code}&from=${today}&to=${today}`,
    );
    return (await res.json()) as {
      counts: Array<{ questionId: string; attempts: number; wrong: number }>;
    };
  }

  test("← 로 도중에 나가도 답한 문제는 회차 통계에 남는다", async ({ page, request }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });
    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();

      // 3문제 중 1문제만 답하고 나간다.
      const answered = await answerAndAdvance(page);
      await page.getByRole("button", { name: "나가기" }).click();
      await expect(page).toHaveURL(/\/quiz$/);

      const json = await pollSessions(request, session.code, 1);
      // 답한 문제만 들어가야 한다 — 안 푼 문제가 오답으로 섞이면 오답률이 망가진다.
      expect(json.counts.map((c) => c.questionId)).toEqual([String(answered)]);
      expect(json.counts[0].attempts).toBe(1);
      expect(json.counts[0].wrong).toBe(0);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("새로고침으로 떠나도 답한 문제가 비콘으로 기록된다", async ({ page, request }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });
    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();

      const answered = await answerAndAdvance(page);
      // 페이지가 사라지는 경로 — 일반 Firestore 쓰기는 끊기고 sendBeacon이 맡는다.
      await page.reload();

      const json = await pollSessions(request, session.code, 1);
      expect(json.counts.map((c) => c.questionId)).toEqual([String(answered)]);
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("도중에 나간 뒤 끝까지 다시 풀어도 같은 문제가 두 번 집계되지 않는다", async ({
    page,
    request,
  }) => {
    const session = await issueSession(request, { picks: PICK_IDS, survey: false });
    try {
      await page.goto(`/?g=${session.code}`);
      await page.getByText("이번 교육 문제").click();

      // 1문제 답하고 이탈 → 그 1문제가 집계된다.
      const first = await answerAndAdvance(page);
      await page.getByRole("button", { name: "나가기" }).click();
      await expect(page).toHaveURL(/\/quiz$/);
      await pollSessions(request, session.code, 1);

      // 다시 들어가 3문제를 끝까지 푼다 → 두 번째 로그가 하나 더 쌓인다.
      await page.goto("/quiz/play?mode=assigned");
      for (let i = 0; i < 3; i++) await answerAndAdvance(page);
      await expect(page).toHaveURL(/\/result\//);

      const json = await pollSessions(request, session.code, 2);
      const again = json.counts.find((c) => c.questionId === String(first))!;
      // 두 번 푼 문제는 시도 2회(이탈분 1 + 완주분 1)로 정확히 잡혀야 한다.
      expect(again.attempts).toBe(2);
      // 나머지 두 문제는 완주분만 1회.
      for (const id of PICK_IDS.filter((x) => x !== String(first))) {
        expect(json.counts.find((c) => c.questionId === id)!.attempts).toBe(1);
      }
    } finally {
      await deleteSession(request, session.code);
    }
  });
});
