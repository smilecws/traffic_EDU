import { request } from "@playwright/test";

/**
 * 테스트 전에 모든 라우트를 한 번 받아 둔다(globalSetup).
 *
 * `next dev`는 라우트를 **처음 요청받을 때** 컴파일한다. 이 프로젝트에서는
 * 그게 5~17초까지 걸려서, 화면 전환을 기다리는 단정이 "앱이 멈췄다"와
 * 구분되지 않는다(실제로 /result/[id] 첫 진입에서 그렇게 보였다).
 *
 * 컴파일을 테스트 밖으로 빼면 실패는 전부 앱의 문제가 된다.
 */
const ROUTES = [
  "/",
  "/quiz",
  "/quiz/play",
  "/quiz/history",
  "/study",
  "/study/1",
  "/guide/exam-order",
  "/guide/prep",
  "/privacy",
  "/notes",
  "/favorites",
  "/stats",
  "/stats/global",
  "/survey",
  "/admin",
  // 동적 라우트도 세그먼트 단위로 컴파일된다 — 아무 id나 한 번 받아 두면 된다.
  "/result/warmup",
  // 라우트 핸들러도 같은 규칙을 따른다.
  "/api/session?code=warmup",
  "/api/admin/session",
  "/api/admin/sessions",
  "/api/admin/stats?scope=all",
  "/api/admin/survey?scope=all",
  "/api/admin/calendar?month=1970-01",
  "/api/admin/question-sets",
];

/**
 * Firestore 에뮬레이터의 데이터를 비운다.
 *
 * 비우지 않으면 지난 실행의 답안 로그·회차가 남아 "응답 N건" 같은 수치가
 * 실행마다 달라진다. 집계를 숫자로 확인하려면 출발점이 같아야 한다.
 * (에뮬레이터 전용 엔드포인트다 — 실제 프로젝트에는 존재하지 않는다.)
 */
async function clearEmulator(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-traffic-edu";
  const url = `http://${host}/emulator/v1/projects/${project}/databases/(default)/documents`;
  const ctx = await request.newContext();
  try {
    const res = await ctx.delete(url, { timeout: 15_000 });
    console.log(`[warmup] Firestore 에뮬레이터 초기화 — ${res.status()}`);
  } catch {
    console.log(
      `[warmup] Firestore 에뮬레이터에 닿지 못했다(${url}) — 회차·통계 테스트는 실패한다`,
    );
  } finally {
    await ctx.dispose();
  }
}

export default async function warmup(): Promise<void> {
  await clearEmulator();
  const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
  const ctx = await request.newContext({ baseURL });
  const started = Date.now();
  for (const route of ROUTES) {
    try {
      await ctx.get(route, { timeout: 120_000 });
    } catch {
      // 컴파일을 돌리는 게 목적이라 상태 코드는 따지지 않는다.
    }
  }
  await ctx.dispose();
  console.log(`[warmup] ${ROUTES.length}개 라우트 준비 — ${Date.now() - started}ms`);
}
