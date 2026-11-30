import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test as base, expect, type Page, type APIRequestContext } from "@playwright/test";
import { QUESTION_CATEGORIES as CATEGORY_LABELS } from "../../lib/data/questionCategories";

/**
 * E2E 공용 도구.
 *
 * - 문제 데이터를 테스트가 직접 읽어 "무엇이 정답인지" 알고 누른다. 화면 색만
 *   보고 판단하면 채점이 틀렸을 때도 테스트가 통과한다.
 * - 처리되지 않은 브라우저 예외는 모든 테스트에서 실패로 올린다(errorGuard).
 */

export interface RawQuestion {
  question_number: number;
  question: string;
  choices: Record<string, string>;
  answers: number[];
  explanation: string;
  image: string[] | null;
  image_explanation: string[] | null;
  explanation_image: string[] | null;
  video: string | null;
  category: string;
}

let cache: RawQuestion[] | null = null;

/** 원본 문제 데이터 전체. */
export function allQuestions(): RawQuestion[] {
  if (!cache) {
    const path = resolve(process.cwd(), "public/data/questions_kor.json");
    cache = JSON.parse(readFileSync(path, "utf8")) as RawQuestion[];
  }
  return cache;
}

/** 문제 번호로 찾기. */
export function byNumber(n: number): RawQuestion {
  const q = allQuestions().find((x) => x.question_number === n);
  if (!q) throw new Error(`문제 ${n}번이 데이터에 없다`);
  return q;
}

/**
 * 테스트에 쓰기 좋은 문제 — 이미지·영상이 없어 로딩이 빠르고 번호가 낮은 것.
 * @param count 몇 개
 * @param answers "single"=정답 1개, "multi"=정답 2개 이상
 */
export function plainQuestions(
  count: number,
  answers: "single" | "multi" = "single",
): RawQuestion[] {
  const picked = allQuestions().filter(
    (q) =>
      !q.image &&
      !q.video &&
      !q.image_explanation &&
      !q.explanation_image &&
      (answers === "single" ? q.answers.length === 1 : q.answers.length > 1),
  );
  if (picked.length < count) {
    throw new Error(`조건에 맞는 문제가 ${picked.length}개뿐이다 (필요 ${count})`);
  }
  return picked.slice(0, count);
}

/** `ids=` 쿼리 문자열용 — 지정한 문제들만 출제시킨다. */
export function idsParam(questions: RawQuestion[]): string {
  return questions.map((q) => q.question_number).join(",");
}

/** 관리자 비밀번호 — `.env.local`에서 읽는다(로그에 찍지 않는다). */
export function adminPassword(): string {
  const env = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  const m = env.match(/^ADMIN_PASSWORD=(.*)$/m);
  const value = m?.[1]?.trim();
  if (!value) throw new Error(".env.local에 ADMIN_PASSWORD가 없다");
  return value;
}

/** KST 오늘(yyyy-MM-dd). */
export function kstToday(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** KST 이번 달(yyyy-MM). */
export function kstMonth(): string {
  return kstToday().slice(0, 7);
}

export interface IssuedSession {
  code: string;
  branch: string;
  survey: boolean;
  picks: string[];
}

/**
 * 관리자 API로 교육 회차를 직접 발급한다 — 화면을 거치지 않는 준비 작업용.
 * 반환된 코드로 `/?g=<code>`에 들어가면 교육생이 QR을 찍은 것과 같다.
 */
export async function issueSession(
  request: APIRequestContext,
  body: { branch?: string; survey?: boolean; picks?: string[] },
): Promise<IssuedSession> {
  const login = await request.post("/api/admin/session", {
    data: { password: adminPassword() },
  });
  expect(login.ok(), "관리자 로그인 실패").toBeTruthy();
  const res = await request.post("/api/admin/sessions", { data: body });
  expect(res.status(), `회차 발급 실패: ${await res.text()}`).toBe(201);
  const json = (await res.json()) as { session: IssuedSession };
  return json.session;
}

/** 발급한 회차를 지운다(답안 로그·설문 응답까지 함께). */
export async function deleteSession(
  request: APIRequestContext,
  code: string,
): Promise<void> {
  await request.post("/api/admin/session", { data: { password: adminPassword() } });
  await request.delete(`/api/admin/sessions?code=${encodeURIComponent(code)}`);
}

/** 풀이 화면에 떠 있는 문제 번호. */
export async function currentNumber(page: Page): Promise<number> {
  const badge = page.locator("main").getByText(/^\d+번$/).first();
  await badge.waitFor();
  return Number((await badge.innerText()).replace("번", ""));
}

/** 보기 버튼. */
export function choice(page: Page, text: string) {
  return page.locator("main").getByRole("button", { name: text, exact: true });
}

/**
 * 현재 문제에 정답/오답을 고른다(제출은 하지 않는다).
 * 정답은 데이터에서 읽어 누르므로, 채점 로직이 틀리면 테스트가 잡아낸다.
 */
export async function pickAnswer(
  page: Page,
  mode: "correct" | "wrong",
): Promise<number> {
  const n = await currentNumber(page);
  const q = byNumber(n);
  const correctTexts = q.answers.map((id) => q.choices[String(id)]);
  const wrongTexts = Object.entries(q.choices)
    .filter(([key]) => !q.answers.includes(Number(key)))
    .map(([, text]) => text);
  const picks = mode === "correct" ? correctTexts : [wrongTexts[0]];
  for (const text of picks) await choice(page, text).click();
  return n;
}

/** 제출 버튼을 눌러 채점한다(즉시 채점 모드). */
export async function submit(page: Page): Promise<void> {
  await page.locator("main").getByRole("button", { name: "제출", exact: true }).click();
}

/** 다음 문제 / 결과 보기 버튼. */
export function advance(page: Page) {
  return page
    .locator("main")
    .getByRole("button", { name: /다음 문제|결과 보기|제출하고 결과 보기/ });
}

/**
 * 처리되지 않은 브라우저 예외를 실패로 올리는 자동 픽스처.
 * 콘솔 에러는 리포트에 첨부만 한다(이미지 404 등으로 쉽게 시끄러워진다).
 */
export const test = base.extend<{ errorGuard: void }>({
  errorGuard: [
    async ({ page }, use, testInfo) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.stack ?? String(err)));
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });

      await use();

      if (consoleErrors.length > 0) {
        await testInfo.attach("console-errors", {
          body: consoleErrors.join("\n"),
          contentType: "text/plain",
        });
      }
      expect(
        pageErrors,
        `브라우저에서 처리되지 않은 예외가 있다:\n${pageErrors.join("\n\n")}`,
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** 분야 원본값(`questions_kor.json`의 category) → 화면 표시 라벨. */
export function categoryLabel(value: string): string {
  const found = CATEGORY_LABELS.find((c) => c.value === value);
  if (!found) throw new Error(`분야 '${value}'의 표시 라벨이 없다`);
  return found.label;
}

/**
 * 카드/행 버튼 — 제목이 화면의 다른 제목(h1 등)과 겹쳐도 집어낸다.
 * MenuCard·OptionRow의 접근 가능한 이름은 "제목 부제" 형태다.
 */
export function cardButton(page: Page, titleThenSubtitle: RegExp) {
  return page.locator("main").getByRole("button", { name: titleThenSubtitle });
}
