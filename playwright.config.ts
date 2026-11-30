import { defineConfig, devices } from "@playwright/test";

/**
 * 브라우저 E2E — 로컬 dev 서버를 실제 Chromium으로 조작한다.
 *
 * 이 앱의 상당 부분(즐겨찾기·오답노트·푼 문제·회차 코드)은 localStorage에
 * 있고, 뒤로가기 가드·이탈 경고는 브라우저 이벤트에 걸려 있다. 단위 테스트로는
 * 닿지 않는 자리라 여기서 본다.
 *
 * 회차/통계/설문 경로는 Firestore 에뮬레이터가 떠 있어야 통과한다:
 *   firebase emulators:start --only firestore --project demo-traffic-edu
 *
 * 파일 이름을 `*.e2e.ts`로 두는 이유: vitest의 기본 수집 패턴(`*.test.*`,
 * `*.spec.*`)에 걸리지 않아야 `npm test`가 이 파일들을 집어 가지 않는다.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  // 라우트 첫 컴파일(최대 십수 초)을 테스트 밖에서 끝낸다 — support/warmup.ts 참고.
  globalSetup: "./e2e/support/warmup.ts",
  // 같은 Firestore 에뮬레이터와 같은 회차 등록부를 공유하므로 직렬로 돈다.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
  },
  projects: [
    {
      // 교육장에서 쓰는 화면은 휴대폰이다. 레이아웃이 max-w-md 기준이라
      // 데스크톱 폭으로 보면 실제와 다른 것을 보게 된다.
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 414, height: 896 } },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
