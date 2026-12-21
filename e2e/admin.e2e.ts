import {
  test,
  expect,
  adminPassword,
  deleteSession,
  issueSession,
  kstToday,
} from "./support/app";
import { ALL_SCOPE_STATS_ENABLED } from "../lib/utils/adminFeatures";

/**
 * 관리자 화면 — 교육 전 발급, 교육 후 조회, 그리고 삭제.
 *
 * 비밀번호는 `.env.local`에서 읽어 입력한다(화면에도 로그에도 남기지 않는다).
 * Firestore 에뮬레이터가 떠 있어야 한다.
 */

/** 관리자 화면에 들어가 비밀번호를 통과한다. */
async function signIn(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "관리자 확인" })).toBeVisible();
  await page.locator('input[type="password"]').fill(adminPassword());
  await page.getByRole("button", { name: /^확인$/ }).click();
  await expect(page.getByRole("heading", { name: "교육반 관리" })).toBeVisible();
}

test.describe("접근 통제", () => {
  test("비밀번호가 틀리면 들여보내지 않는다", async ({ page }) => {
    await page.goto("/admin");
    await page.locator('input[type="password"]').fill("definitely-wrong-xyz");
    await page.getByRole("button", { name: /^확인$/ }).click();

    await expect(page.getByText("비밀번호가 올바르지 않습니다.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "교육반 관리" })).toHaveCount(0);
  });

  test("비밀번호가 맞으면 관리 화면이 열린다", async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole("tab", { name: "교육반 관리" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "통계 조회" })).toBeVisible();
  });

  test("나가기를 누르면 다시 비밀번호를 묻는다", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: "나가기" }).click();
    await expect(page.getByRole("heading", { name: "관리자 확인" })).toBeVisible();

    // 새로고침해도 잠긴 상태여야 한다(쿠키가 지워졌다).
    await page.reload();
    await expect(page.getByRole("heading", { name: "관리자 확인" })).toBeVisible();
  });

  test("한 번 확인하면 새로고침해도 유지된다", async ({ page }) => {
    await signIn(page);
    await page.reload();
    await expect(page.getByRole("heading", { name: "교육반 관리" })).toBeVisible();
  });
});

test.describe("교육반 생성", () => {
  test("QR을 누르면 전체 화면으로 크게 뜨고 ESC로 닫힌다", async ({ page, request }) => {
    await signIn(page);
    await page.getByPlaceholder("예: 음주반 / 홍길동 교수자").fill("E2E 확대반");
    await page.getByRole("button", { name: /교육반 생성/ }).click();

    const qr = page.locator("canvas[aria-label$='회차 참여 QR']");
    await expect(qr).toBeVisible();
    const code = ((await qr.getAttribute("aria-label")) ?? "").replace(" 회차 참여 QR", "");

    try {
      await page.getByRole("button", { name: `${code} 회차 참여 QR 크게 보기` }).click();
      const dialog = page.getByRole("dialog", { name: `${code} 회차 참여 QR 전체 화면` });
      await expect(dialog).toBeVisible();

      // 작은 카드 QR(200px)보다 훨씬 크게 그려진다.
      const box = await dialog.locator("canvas").boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(300);

      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    } finally {
      await deleteSession(request, code);
    }
  });

  test("발급하면 QR과 최근 발급 목록에 올라온다", async ({ page, request }) => {
    await signIn(page);
    await page.getByPlaceholder("예: 음주반 / 홍길동 교수자").fill("E2E 발급반");
    await page.getByRole("button", { name: /교육반 생성/ }).click();

    // QR 캔버스의 aria-label에 발급된 코드가 들어 있다.
    const qr = page.locator("canvas[aria-label$='회차 참여 QR']");
    await expect(qr).toBeVisible();
    const label = (await qr.getAttribute("aria-label")) ?? "";
    const code = label.replace(" 회차 참여 QR", "");
    expect(code, "QR 라벨에서 회차 코드를 읽지 못했다").toMatch(/^[a-z0-9-]{1,24}$/);

    try {
      // 최근 발급 목록에 코드와 교육반 이름이 보인다.
      // (코드는 QR 링크와 목록 양쪽에 찍히므로 목록 항목은 삭제 버튼으로 집는다.)
      await expect(page.getByText("아직 발급한 회차가 없습니다.")).toHaveCount(0);
      await expect(page.getByRole("button", { name: `${code} 회차 삭제` })).toBeVisible();
      await expect(page.getByText(/E2E 발급반/)).toBeVisible();
    } finally {
      await deleteSession(request, code);
    }
  });

  test("설문을 켜고 발급하면 목록에 설문 건수가 표시된다", async ({ page, request }) => {
    await signIn(page);
    await page.getByPlaceholder("예: 음주반 / 홍길동 교수자").fill("E2E 설문켜기");
    await page.getByText("만족도 조사 함께 받기").click();
    await page.getByRole("button", { name: /교육반 생성/ }).click();

    const qr = page.locator("canvas[aria-label$='회차 참여 QR']");
    await expect(qr).toBeVisible();
    const code = ((await qr.getAttribute("aria-label")) ?? "").replace(" 회차 참여 QR", "");

    try {
      await expect(page.getByText(/설문 0건/)).toBeVisible();
    } finally {
      await deleteSession(request, code);
    }
  });

  test("지정 출제를 켜면 문제를 고르기 전에는 발급을 막는다", async ({ page }) => {
    await signIn(page);
    await page.getByText("지정한 문제만 출제하기").click();

    await expect(page.getByText("고른 문제가 없습니다")).toBeVisible();
    await expect(page.getByRole("button", { name: /교육반 생성/ })).toBeDisabled();
    await expect(
      page.getByText("지정 출제를 켰습니다 — 출제할 문제를 고른 뒤 발급해 주세요."),
    ).toBeVisible();
  });

  test("번호를 직접 적어 지정 출제를 발급한다", async ({ page, request }) => {
    await signIn(page);
    await page.getByText("지정한 문제만 출제하기").click();

    // 번호를 문제로 바꾸려면 문제 데이터(1136문항)가 먼저 와 있어야 한다.
    // 로딩 중에 누르면 앱이 "잠시 후 다시" 로 거절한다 — 그 상태를 기다린다.
    // ("문제 고르기"가 활성이면 questions 로드가 끝났다는 뜻이다.)
    await expect(page.getByRole("button", { name: "문제 고르기" })).toBeEnabled();

    // 범위 표기(101-103)까지 풀어서 받아야 한다.
    await page.getByLabel("지정 문제 번호").fill("12, 45, 101-103");
    await page.getByRole("button", { name: "적용" }).click();
    await expect(page.getByText("5문제 선택")).toBeVisible();

    await page.getByRole("button", { name: /교육반 생성/ }).click();
    const qr = page.locator("canvas[aria-label$='회차 참여 QR']");
    await expect(qr).toBeVisible();
    const code = ((await qr.getAttribute("aria-label")) ?? "").replace(" 회차 참여 QR", "");

    try {
      await expect(page.getByText(/지정 5문제/)).toBeVisible();
      // 서버에 실제로 그 번호들이 저장됐는지 공개 조회로 확인한다.
      const res = await request.get(`/api/session?code=${code}`);
      const json = (await res.json()) as { ok: boolean; picks: string[] };
      expect(json.ok).toBe(true);
      expect(json.picks.sort()).toEqual(["101", "102", "103", "12", "45"].sort());
    } finally {
      await deleteSession(request, code);
    }
  });

  test("같은 날 두 번 발급해도 코드가 겹치지 않는다", async ({ page, request }) => {
    await signIn(page);
    const codes: string[] = [];
    const qr = page.locator("canvas[aria-label$='회차 참여 QR']");

    for (const branch of ["춘천 오전", "서울 오후"]) {
      await page.getByPlaceholder("예: 음주반 / 홍길동 교수자").fill(branch);
      await page.getByRole("button", { name: /교육반 생성/ }).click();
      // 발급은 왕복이다 — QR 라벨이 **새 코드로** 바뀔 때까지 기다려야
      // 직전 회차의 코드를 두 번 읽는다.
      await expect(qr).toBeVisible();
      const previous = codes[codes.length - 1];
      if (previous) {
        await expect(qr).not.toHaveAttribute("aria-label", `${previous} 회차 참여 QR`);
      }
      const code = ((await qr.getAttribute("aria-label")) ?? "").replace(" 회차 참여 QR", "");
      await expect(page.getByRole("button", { name: `${code} 회차 삭제` })).toBeVisible();
      codes.push(code);
    }

    try {
      expect(codes[0]).not.toBe(codes[1]);
      await expect(page.getByText(/춘천 오전/)).toBeVisible();
      await expect(page.getByText(/서울 오후/)).toBeVisible();
    } finally {
      for (const code of codes) await deleteSession(request, code);
    }
  });

  test("목록에서 회차를 지우면 확인을 묻고 사라진다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "E2E 삭제대상", survey: false });
    await signIn(page);

    const row = page.getByRole("button", { name: `${session.code} 회차 삭제` });
    await expect(row).toBeVisible();
    page.once("dialog", (dialog) => void dialog.accept());
    await row.click();

    await expect(row).toHaveCount(0);
    // 교육생 쪽에서도 닫혀야 한다.
    const res = await request.get(`/api/session?code=${session.code}`);
    expect(((await res.json()) as { ok: boolean }).ok).toBe(false);
  });

  test("삭제를 취소하면 회차가 남는다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "E2E 삭제취소", survey: false });
    try {
      await signIn(page);
      const row = page.getByRole("button", { name: `${session.code} 회차 삭제` });
      await expect(row).toBeVisible();
      page.once("dialog", (dialog) => void dialog.dismiss());
      await row.click();
      await expect(row).toBeVisible();
    } finally {
      await deleteSession(request, session.code);
    }
  });
});

test.describe("통계 조회", () => {
  /** 회차 하나에 답안 로그와 설문 응답을 심어 둔다. */
  async function seed(
    request: import("@playwright/test").APIRequestContext,
    branch: string,
  ) {
    const session = await issueSession(request, { branch, survey: true, picks: [] });
    // 1번은 두 번 다 틀리고, 2번은 한 번만 틀린다.
    await request.post("/api/answer-log", {
      data: { items: [{ q: "1", c: false }, { q: "2", c: false }], g: session.code },
    });
    await request.post("/api/answer-log", {
      data: { items: [{ q: "1", c: false }, { q: "2", c: true }], g: session.code },
    });
    await request.post("/api/survey", {
      data: {
        code: session.code,
        ratings: { ease: 5, recall: 4, law: 5, reuse: 5 },
        frequency: 1,
        comment: "E2E 주관식",
      },
    });
    return session;
  }

  test("코드로 직접 조회하면 그 회차의 오답 문항과 만족도가 나온다", async ({ page, request }) => {
    const session = await seed(request, "E2E 통계반");
    try {
      await signIn(page);
      await page.getByRole("tab", { name: "통계 조회" }).click();

      await page.getByText("코드로 직접 조회").click();
      await page.getByPlaceholder("예: 1124-chuncheon-7k2").fill(session.code);
      await page.getByRole("button", { name: /^조회$/ }).click();

      // 오답 문항 목록 — 1번이 2회 모두 오답이다.
      await expect(page.getByText("이 회차에서 틀린 문항이 없습니다.")).toHaveCount(0);
      await expect(page.getByText("1번").first()).toBeVisible();

      // 만족도 카드 — 응답 1건.
      await expect(page.getByRole("heading", { name: "만족도 조사" })).toBeVisible();
      await expect(page.getByText(/응답 1건/)).toBeVisible();
      await expect(page.getByText("E2E 주관식")).toBeVisible();
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("잘못된 코드 형식은 조회 전에 막는다", async ({ page }) => {
    await signIn(page);
    await page.getByRole("tab", { name: "통계 조회" }).click();
    await page.getByText("코드로 직접 조회").click();
    await page.getByPlaceholder("예: 1124-chuncheon-7k2").fill("대문자 와 공백!!");

    await expect(
      page.getByText("코드는 소문자·숫자·하이픈 1~24자여야 합니다."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^조회$/ })).toBeDisabled();
  });

  test("달력에서 오늘 날짜를 펼쳐 회차를 고르면 바로 조회된다", async ({ page, request }) => {
    const session = await seed(request, "E2E 달력반");
    try {
      await signIn(page);
      await page.getByRole("tab", { name: "통계 조회" }).click();

      const day = Number(kstToday().slice(-2));
      const cell = page.getByRole("button", { name: new RegExp(`^${day}일 세션 \\d+건$`) });
      await expect(cell).toBeVisible();

      // 기록이 하루뿐인 달은 그 날이 자동으로 펼쳐진다(탭 한 번 절약).
      // 이미 펼쳐진 날을 누르면 접히므로, 접혀 있을 때만 누른다.
      const group = page.getByRole("button", { name: new RegExp(session.code) });
      if (!(await group.isVisible())) {
        await cell.click();
      }
      await expect(group).toBeVisible();
      await group.click();

      await expect(page.getByRole("heading", { name: "만족도 조사" })).toBeVisible();
      await expect(page.getByText(/응답 1건/)).toBeVisible();
    } finally {
      await deleteSession(request, session.code);
    }
  });

  test("회차 무관 전체 기간 조회는 회차 코드 없는 응답까지 센다", async ({ page, request }) => {
    test.skip(
      !ALL_SCOPE_STATS_ENABLED,
      "회차 무관 기간 조회를 읽기 한도 때문에 꺼 두었다(lib/utils/adminFeatures.ts).",
    );
    // 회차 코드 없이 들어온 응답 — 교육장 밖 개인 학습.
    await request.post("/api/answer-log", {
      data: { items: [{ q: "7", c: false }] },
    });
    await signIn(page);
    await page.getByRole("tab", { name: "통계 조회" }).click();
    await page.getByRole("button", { name: "전체 기간" }).click();

    // 기본 임계값(2건 이상)에서는 1회만 응답된 문항이 걸러진다.
    await expect(page.getByText("7번")).toHaveCount(0);
    await page.getByLabel("최소 응답 수").selectOption({ label: "1건 이상" });
    await expect(page.getByText(/^7번 ·/)).toBeVisible();
  });

  test("응답이 없는 기간은 틀린 문항이 없다고 알려 준다", async ({ page, request }) => {
    const session = await issueSession(request, { branch: "E2E 빈회차", survey: false });
    try {
      await signIn(page);
      await page.getByRole("tab", { name: "통계 조회" }).click();
      await page.getByText("코드로 직접 조회").click();
      await page.getByPlaceholder("예: 1124-chuncheon-7k2").fill(session.code);
      await page.getByRole("button", { name: /^조회$/ }).click();

      await expect(
        page.getByText("이 조건에 해당하는 기록이 없습니다. 회차 코드와 날짜를 확인하세요."),
      ).toBeVisible();
      await expect(page.getByText("세션 0회 · 응답 0건 중 오답 0건")).toBeVisible();
      // 설문을 켜지 않았어도 카드는 남겨 "조회가 안 된 것"과 구분해 준다.
      await expect(page.getByText("이 조건에서는 만족도 응답이 없습니다.")).toBeVisible();
    } finally {
      await deleteSession(request, session.code);
    }
  });
});
