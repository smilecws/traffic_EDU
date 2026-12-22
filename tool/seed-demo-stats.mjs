// 발표용 시연 데이터 생성 도구 (독립 Node 스크립트, 사람이 직접 실행)
//
// 2026년 11월~12월 초 교육 회차·답안 로그·만족도 응답을 **만들어** Firestore에 넣는다.
// 실제로 교육이 진행되어 쌓인 기록이 아니라, 관리자 화면(/admin)의 오답률·분야
// 차트·만족도 집계·CSV 내보내기가 빈 화면이 아닌 상태로 보이게 하려고 합성한
// 값이다. 숫자 자체에는 아무 의미가 없다.
//
//   node seed-demo-stats.mjs                    # 무엇이 들어갈지만 출력(예행연습)
//   node seed-demo-stats.mjs --confirm          # 실제로 넣기
//   node seed-demo-stats.mjs --remove           # 무엇이 지워질지만 출력
//   node seed-demo-stats.mjs --remove --confirm # 넣은 것을 되돌리기
//
//   --set=extra 를 붙이면 "추가분"(11월 나머지 평일 + 12월 1~3일)을 다룬다.
//   --set=bulk 는 "대량분"(11월 평일 + 12월 1~3일, 하루 4~5회차, 100회차)이다.
//   --set=prepost 는 "사전·사후"(12월 춘천·원주, 교육 하루에 13:00 사전 +
//   16:30 사후 2회차, 14회차)다.
//   기본 세트(base)와 따로 넣고 따로 지운다 — 각 세트에 기본 시드가 따로 있다.
//
// ──────────────────────────────────────────────────────────────────────────
// 되돌리기가 되는 이유 — 같은 시드에서 같은 회차 코드가 나온다
//
// 회차 코드를 `crypto.getRandomValues`로 뽑으면(앱의 `issueGroupCode`가 그렇게
// 한다) 실행할 때마다 달라져서, 나중에 "내가 넣은 것만" 골라 지울 수가 없다.
// 그래서 여기서는 고정 시드 PRNG로 뽑는다. `--remove`는 같은 시드로 계획을 다시
// 세워 그 코드들만 지우므로, 실제 교육으로 쌓인 기록은 건드리지 않는다.
//
// 시드를 바꿔 여러 벌을 넣었다면 넣을 때 쓴 시드로 각각 지워야 한다
// (`--seed=<정수>`). 기본 시드는 DEFAULT_SEED 하나다.
//
// ──────────────────────────────────────────────────────────────────────────
// 넣기 전에 반드시 — aggregate 워크플로를 멈춰야 한다
//
// `.github/workflows/aggregate.yml`이 매일 KST 06:00에 `answer_logs` **전체**를
// 집계해 `aggregates.json`을 발행하고, 그 파일이 교육생 화면의 "전체 사용자
// 오답률"에 그대로 뜬다. 즉 이 데이터를 운영 프로젝트에 넣고 그냥 두면, 발표와
// 상관없이 다음 아침에 합성된 숫자가 실제 교육생의 통계 화면으로 올라간다.
//
//   GitHub → Actions → aggregate → ⋯ → Disable workflow
//
// 로 멈춰 두고, 발표가 끝나고 `--remove`까지 마친 뒤 다시 켠다. 켠 다음
// `aggregate`를 한 번 수동 실행(Run workflow)하면 공개 집계가 실제 데이터
// 기준으로 돌아온다.
//
// ──────────────────────────────────────────────────────────────────────────
// 문제 세트 교체와의 관계
//
// 답안 로그는 문제를 **문제번호 값으로** 가리킨다(`items[].q`). 2026-11-30에
// 문제 데이터를 교체했으므로, 여기서 만드는 번호는 모두 **교체 후 현재 세트**를
// 가리킨다. 관리자 화면이 현재 세트로 조인해 문제 본문을 보여주기 때문에 그래야
// 화면이 맞아떨어진다. 앞으로 세트를 또 교체하면 이 데이터도 의미를 잃는다.
//
// 인증은 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)로만 한다.
// 키가 기기에 없으면 Actions → seed-demo-stats 워크플로로 실행한다.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import admin from "firebase-admin";
import { initFirestore } from "./firestore-admin.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

/** 한 배치에 담을 쓰기 수. Firestore 일괄 쓰기 상한(500)보다 낮게 잡는다. */
const BATCH_SIZE = 400;

/** 합성 대상 연도. 회차 항목에 month가 없으면 MONTH(11월)로 본다. */
const YEAR = 2026;
const MONTH = 11;

/**
 * 기본 시드. **이 값이 회차 코드를 결정한다** — 넣기와 지우기가 같은 값을 써야
 * 한다. 바꾸면 완전히 다른 한 벌이 나온다.
 */
const DEFAULT_SEED = 20261130;

/** 추가분(--set=extra)의 기본 시드. 기본 세트와 코드가 겹치지 않게 따로 둔다. */
const EXTRA_DEFAULT_SEED = 20261203;

/** 컬렉션 이름 — 앱 코드(sessionRegistry.ts)와 같아야 한다. */
const SESSIONS = "sessions";
const ANSWER_LOGS = "answer_logs";
const SURVEY_RESPONSES = "survey_responses";

/**
 * 합성할 교육 회차.
 *
 * 날짜는 모두 2026년 11월의 평일이다. 교육반 이름에는 사람 이름을 넣지 않는다 —
 * 개인정보를 받지 않는 것이 이 서비스의 전제이고, 등록부의 `branch`는 관리자가
 * 목록에서 알아보기 위한 메모일 뿐이다.
 *
 * `assigned: true`인 회차는 지정 출제다. 그 회차의 교육생은 **모두 같은 40문항**을
 * 풀기 때문에 그 문항들의 응답 수가 20건대로 모인다. 나머지 회차는 랜덤 출제라
 * 문제은행 전체에 얕게 퍼진다. 실제 운영에서도 이 두 가지가 섞인다.
 */
/**
 * `cohort`는 그 회차 전체의 오답 확률에 곱하는 계수다.
 *
 * 없으면 모든 회차가 30% 근처로 모여서, 회차를 나란히 놓는 순간 합성임이
 * 드러난다. 실제로는 교육반 성격에 따라 성적이 꽤 벌어진다 — 경력자가 받는
 * 보수교육은 평균보다 잘 보고, 신규 종사자 교육은 못 본다. 그 차이를 값으로
 * 박아 둔다(1보다 크면 그 회차가 평균보다 많이 틀린다).
 */
const SESSION_PLAN = [
  { day: 3, branch: "서울 1반 · 운수종사자 보수교육", students: 24, survey: true, assigned: false, cohort: 0.92 },
  { day: 5, branch: "춘천 1반 · 운수종사자 보수교육", students: 18, survey: true, assigned: false, cohort: 1.04 },
  { day: 6, branch: "서울 2반 · 운수종사자 보수교육", students: 21, survey: false, assigned: false, cohort: 0.81 },
  { day: 10, branch: "서울 3반 · 신규 종사자 교육", students: 26, survey: true, assigned: true, cohort: 1.26 },
  { day: 12, branch: "춘천 2반 · 운수종사자 보수교육", students: 16, survey: true, assigned: false, cohort: 0.97 },
  { day: 13, branch: "서울 4반 · 운수종사자 보수교육", students: 23, survey: false, assigned: false, cohort: 0.88 },
  { day: 17, branch: "서울 5반 · 신규 종사자 교육", students: 29, survey: true, assigned: true, cohort: 1.18 },
  { day: 19, branch: "춘천 3반 · 운수종사자 보수교육", students: 15, survey: true, assigned: false, cohort: 1.11 },
  { day: 20, branch: "서울 6반 · 운수종사자 보수교육", students: 22, survey: false, assigned: false, cohort: 0.85 },
  { day: 24, branch: "서울 7반 · 신규 종사자 교육", students: 27, survey: true, assigned: true, cohort: 1.33 },
  { day: 26, branch: "춘천 4반 · 운수종사자 보수교육", students: 17, survey: true, assigned: false, cohort: 1.0 },
];

/**
 * 추가분 — 기본 세트가 비워 둔 11월 평일과 12월 1~3일.
 *
 * 기본 세트(SESSION_PLAN)는 이미 운영 프로젝트에 들어가 있으므로 **건드리지
 * 않는다**. 거기에 항목을 끼워 넣으면 난수 순서가 바뀌어 회차 코드가 달라지고,
 * `--remove`가 이미 넣은 회차를 찾지 못한다. 그래서 별도 세트·별도 시드로 둔다.
 * 반 번호는 기본 세트에 이어 매긴다.
 */
const EXTRA_SESSION_PLAN = [
  { month: 11, day: 2, branch: "서울 8반 · 운수종사자 보수교육", students: 22, survey: true, assigned: false, cohort: 0.9 },
  { month: 11, day: 4, branch: "춘천 5반 · 운수종사자 보수교육", students: 17, survey: false, assigned: false, cohort: 1.06 },
  { month: 11, day: 9, branch: "원주 1반 · 운수종사자 보수교육", students: 19, survey: true, assigned: false, cohort: 0.99 },
  { month: 11, day: 11, branch: "서울 9반 · 신규 종사자 교육", students: 28, survey: true, assigned: true, cohort: 1.22 },
  { month: 11, day: 16, branch: "춘천 6반 · 운수종사자 보수교육", students: 16, survey: true, assigned: false, cohort: 1.08 },
  { month: 11, day: 18, branch: "서울 10반 · 운수종사자 보수교육", students: 24, survey: false, assigned: false, cohort: 0.86 },
  { month: 11, day: 23, branch: "원주 2반 · 운수종사자 보수교육", students: 18, survey: true, assigned: false, cohort: 1.02 },
  { month: 11, day: 25, branch: "서울 11반 · 신규 종사자 교육", students: 30, survey: true, assigned: true, cohort: 1.29 },
  { month: 11, day: 27, branch: "춘천 7반 · 운수종사자 보수교육", students: 15, survey: true, assigned: false, cohort: 0.95 },
  { month: 11, day: 30, branch: "서울 12반 · 운수종사자 보수교육", students: 23, survey: false, assigned: false, cohort: 0.83 },
  { month: 12, day: 1, branch: "서울 13반 · 신규 종사자 교육", students: 27, survey: true, assigned: true, cohort: 1.2 },
  { month: 12, day: 2, branch: "춘천 8반 · 운수종사자 보수교육", students: 18, survey: true, assigned: false, cohort: 1.03 },
  { month: 12, day: 2, branch: "원주 3반 · 운수종사자 보수교육", students: 16, survey: true, assigned: false, cohort: 0.94 },
  { month: 12, day: 3, branch: "서울 14반 · 운수종사자 보수교육", students: 25, survey: true, assigned: false, cohort: 0.89 },
];

/** 대량분(--set=bulk)의 기본 시드. */
const BULK_DEFAULT_SEED = 20261204;

/** 대량분 회차 수. */
const BULK_SESSION_COUNT = 100;

/**
 * 대량분 회차 계획을 **고정 규칙으로** 만든다 — 11월 평일 + 12월 1~3일에
 * 하루 4~5회차, 전국 여러 지역.
 *
 * 100개를 손으로 적는 대신 생성하지만, 계획 자체는 시드와 무관한 고정 PRNG로
 * 만든다. 시드가 계획까지 바꾸면 `--seed`를 바꿔 지울 때 회차 목록이 달라져
 * 헷갈리기 때문이다(시드는 회차 코드와 풀이 결과만 정한다).
 * 반 번호는 기본 세트·추가분에 이어 매긴다.
 */
function buildBulkPlan() {
  const rng = mulberry32(0xb01c);
  const days = [];
  for (let d = 2; d <= 30; d += 1) {
    const dow = new Date(Date.UTC(YEAR, 10, d)).getUTCDay();
    if (dow !== 0 && dow !== 6) days.push({ month: 11, day: d });
  }
  for (const d of [1, 2, 3]) days.push({ month: 12, day: d });

  // 이미 쓴 반 번호 다음부터. 새 지역은 1반부터.
  const nextNo = { 서울: 15, 춘천: 9, 원주: 4 };
  const regions = ["서울", "서울", "춘천", "원주", "강릉", "인천", "수원", "대전", "청주", "전주", "광주", "대구", "부산", "창원"];

  const plan = [];
  let remaining = BULK_SESSION_COUNT;
  days.forEach((d, i) => {
    const left = days.length - i;
    const count = Math.round(remaining / left);
    for (let k = 0; k < count; k += 1) {
      const region = regions[Math.floor(rng() * regions.length)];
      const no = nextNo[region] ?? 1;
      nextNo[region] = no + 1;
      const isNew = rng() < 0.27;
      plan.push({
        month: d.month,
        day: d.day,
        branch: `${region} ${no}반 · ${isNew ? "신규 종사자 교육" : "운수종사자 보수교육"}`,
        students: randInt(rng, 14, 30),
        survey: rng() < 0.72,
        assigned: isNew && rng() < 0.6,
        cohort: Math.round((isNew ? 1.1 + rng() * 0.25 : 0.8 + rng() * 0.3) * 100) / 100,
      });
    }
    remaining -= count;
  });
  return plan;
}

/** 사전·사후(--set=prepost)의 기본 시드. */
const PREPOST_DEFAULT_SEED = 20261221;

/**
 * 사전·사후 평가 세트 — 2026년 12월 춘천·원주 교육.
 *
 * 교육 하루에 **회차 2건**이 생긴다. 강의 전 13:00에 사전 평가, 강의 후 16:30에
 * 사후 평가를 본다. 앱에는 사전/사후라는 개념이 없으므로(회차를 식별하는 것은
 * 코드뿐이다) 등록부 이름 끝에 `· 사전` / `· 사후`를 붙여 구분한다.
 *
 * 세 가지가 이 세트에만 있다.
 *
 * - `phase` — 풀이 시각을 정한다(`PHASE_WINDOW`). 다른 세트는 교육 시간 전체에
 *   흩뿌리지만, 사전·사후는 시각 자체가 데이터의 일부다.
 * - `pair` — 같은 교육의 사전·사후를 묶는다. 두 회차가 **같은 40문항**을 풀어야
 *   문항별 향상도를 비교할 수 있으므로, `buildPlan`이 짝의 `picks`를 공유한다.
 * - 사후의 `cohort` — 사전의 0.5~0.6배로 둔다. 교육을 받고 나면 덜 틀리는 것이
 *   이 데이터가 보여줄 내용이고, 그 차이가 없으면 사전·사후를 나눈 의미가 없다.
 *
 * 인원은 josh가 교육별로 준 값이다(사전 기준). 사후는 중도 이탈·미응시를 반영해
 * 90~97% 수준으로 줄여 적었다 — 실제로도 사후 응시자가 사전보다 적다.
 * 만족도 설문은 교육이 끝난 뒤 받으므로 **사후 회차에서만** 켠다.
 */
const PREPOST_SESSION_PLAN = [
  // 춘천 음주 공통 — 12/8, 12/22
  { month: 12, day: 8, branch: "춘천 음주 공통 · 사전", students: 57, survey: false, assigned: true, cohort: 1.14, phase: "pre", pair: "cc-eum-1208" },
  { month: 12, day: 8, branch: "춘천 음주 공통 · 사후", students: 53, survey: true, assigned: true, cohort: 0.62, phase: "post", pair: "cc-eum-1208" },
  { month: 12, day: 22, branch: "춘천 음주 공통 · 사전", students: 45, survey: false, assigned: true, cohort: 1.08, phase: "pre", pair: "cc-eum-1222" },
  { month: 12, day: 22, branch: "춘천 음주 공통 · 사후", students: 43, survey: true, assigned: true, cohort: 0.61, phase: "post", pair: "cc-eum-1222" },

  // 춘천 법준 — 12/14, 12/28
  { month: 12, day: 14, branch: "춘천 법준 · 사전", students: 37, survey: false, assigned: true, cohort: 1.21, phase: "pre", pair: "cc-bj-1214" },
  { month: 12, day: 14, branch: "춘천 법준 · 사후", students: 34, survey: true, assigned: true, cohort: 0.63, phase: "post", pair: "cc-bj-1214" },
  { month: 12, day: 28, branch: "춘천 법준 · 사전", students: 18, survey: false, assigned: true, cohort: 1.16, phase: "pre", pair: "cc-bj-1228" },
  { month: 12, day: 28, branch: "춘천 법준 · 사후", students: 17, survey: true, assigned: true, cohort: 0.6, phase: "post", pair: "cc-bj-1228" },

  // 원주 공통 — 12/8, 12/22
  { month: 12, day: 8, branch: "원주 공통 · 사전", students: 53, survey: false, assigned: true, cohort: 1.05, phase: "pre", pair: "wj-gt-1208" },
  { month: 12, day: 8, branch: "원주 공통 · 사후", students: 48, survey: true, assigned: true, cohort: 0.58, phase: "post", pair: "wj-gt-1208" },
  { month: 12, day: 22, branch: "원주 공통 · 사전", students: 50, survey: false, assigned: true, cohort: 1.11, phase: "pre", pair: "wj-gt-1222" },
  { month: 12, day: 22, branch: "원주 공통 · 사후", students: 48, survey: true, assigned: true, cohort: 0.6, phase: "post", pair: "wj-gt-1222" },

  // 원주 법준 — 12/3
  { month: 12, day: 3, branch: "원주 법준 · 사전", students: 25, survey: false, assigned: true, cohort: 1.18, phase: "pre", pair: "wj-bj-1203" },
  { month: 12, day: 3, branch: "원주 법준 · 사후", students: 23, survey: true, assigned: true, cohort: 0.64, phase: "post", pair: "wj-bj-1203" },
];

/**
 * 사전·사후의 풀이 시각 창 (KST).
 *
 * `[시, 분, 분산]` — 그 시각부터 분산 범위 안에 흩어진다. 한 교육반이 동시에
 * 시작해 각자 속도로 끝내므로, 사전은 13:00~13:40, 사후는 16:30~17:10에 몰린다.
 */
const PHASE_WINDOW = {
  pre: { hour: 13, minute: 0, spanMin: 40 },
  post: { hour: 16, minute: 30, spanMin: 40 },
};

/** 세트 이름 → 회차 계획·기본 시드. */
const SETS = {
  base: { plan: SESSION_PLAN, defaultSeed: DEFAULT_SEED, label: "기본 세트 (2026-11)" },
  extra: { plan: EXTRA_SESSION_PLAN, defaultSeed: EXTRA_DEFAULT_SEED, label: "추가분 (2026-11 빈 평일 + 12-01~03)" },
  bulk: { plan: null, defaultSeed: BULK_DEFAULT_SEED, label: "대량분 100회차 (2026-11 평일 + 12-01~03, 전국)" },
  prepost: {
    plan: PREPOST_SESSION_PLAN,
    defaultSeed: PREPOST_DEFAULT_SEED,
    label: "사전·사후 14회차 (2026-12 춘천·원주, 13:00/16:30)",
  },
};

/** 한 회차에서 출제되는 문항 수 — 앱의 SESSION_SIZE와 같다. */
const SESSION_SIZE = 40;

/**
 * 분야별 난이도 가산치(오답 확률에 더한다).
 *
 * 전부 같은 난이도로 두면 분야 차트가 평평해져서 "어느 분야가 약한가"를 보여
 * 주는 화면의 의미가 사라진다. 수치를 외워야 하는 분야를 어렵게, 상식에 가까운
 * 분야를 쉽게 잡았다.
 *
 * **`사진 및 상황문제`와 `동영상문제`는 일부러 가장 낮게 둔다.** 원래는 출제
 * 형식이 까다롭다고 보아 가장 높게(+0.13 / +0.11) 잡았으나, josh가 두 분야를
 * 10~15%로 낮추라고 했다(2026-12-21). 그림·영상을 보고 판단하는 문제는 실제로
 * 글로만 된 문제보다 잘 맞힌다는 쪽이다. 값은 전체 집계가 그 범위에 들어오도록
 * 맞췄다 — 사진 13.9%, 동영상 12.2%. 되돌리면 두 분야가 다시 차트 1·2위가 되니
 * "값이 거꾸로 됐다"고 보고 고치지 말 것.
 */
const CATEGORY_BIAS = {
  "속도/과속": 0.07,
  "친환경/전기수소차": 0.07,
  "면허/행정처분/처벌": 0.05,
  "안전표지/노면표시": 0.03,
  "자동차 구조/장치": 0.02,
  "차로/통행방법": 0.0,
  "사고/응급조치/보험": -0.01,
  "이륜차/자전거/PM": -0.02,
  "신호/교차로": -0.03,
  "보행자/교통약자": -0.05,
  "음주/약물/과로": -0.09,
  // josh 지시로 낮춘 두 분야 — 위 주석 참고.
  "동영상문제": -0.1,
  "사진 및 상황문제": -0.12,
};

/** 문항 난이도의 기준선(오답 확률). */
const BASE_WRONG_RATE = 0.27;

/** 난이도 하한·상한 — 전원 정답/전원 오답인 문항은 집계에서 쓸모가 없다. */
const MIN_WRONG_RATE = 0.04;
const MAX_WRONG_RATE = 0.82;

/**
 * 만족도 주관식 의견 풀.
 *
 * 설문이 「교통안전 모의학습 **앱 이용** 만족도 조사」이므로 의견도 앱에 대한
 * 것만 쓴다 — 강의·강사·교육 시간 이야기를 섞으면 설문 문항과 어긋난다.
 *
 * 개인 식별 정보가 들어가지 않게 쓴다(이름·소속·연락처 없음). 실제 응답에서도
 * 주관식은 소수만 적으므로, 응답자 전원에게 붙이지 않는다.
 */
const COMMENTS = [
  "QR로 바로 접속해서 푸는 점이 편했습니다.",
  "앱이 가벼워서 휴대폰으로도 끊김 없이 풀렸습니다.",
  "따로 설치할 필요가 없어서 좋았습니다.",
  "글씨가 조금 더 크면 보기 편할 것 같습니다.",
  "해설이 자세해서 틀린 이유를 알 수 있었습니다.",
  "틀린 문제만 다시 볼 수 있어서 복습에 좋았습니다.",
  "문제 수가 적당해서 집중할 수 있었습니다.",
  "사진 문제는 화면에서 확대가 되어 편했습니다.",
  "영상 문제가 조금 어려웠지만 도움이 되었습니다.",
  "개정된 내용을 앱으로 확인할 수 있어서 유익했습니다.",
  "교육이 끝나고도 틈틈이 볼 수 있을 것 같습니다.",
  "표지판 문제를 좀 더 다뤄 주셨으면 합니다.",
  "중간에 그만두면 이어서 풀 수 있으면 좋겠습니다.",
  "버튼이 큼직해서 누르기 편했습니다.",
  "분야별로 골라 풀 수 있는 점이 좋았습니다.",
  "데이터가 적게 드는 것 같아 부담이 없었습니다.",
];

/** 회차 코드 접미사 알파벳 — 앱의 SUFFIX_ALPHABET과 같다(혼동 글자 제외). */
const SUFFIX_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

/* ------------------------------------------------------------------ *
 * 결정적 난수
 * ------------------------------------------------------------------ */

/**
 * mulberry32 — 시드 하나로 같은 수열을 재현하는 PRNG.
 *
 * 암호용이 아니다. 여기서 필요한 성질은 "같은 시드 → 같은 회차 코드"뿐이고,
 * 그게 `--remove`가 자기가 넣은 것만 지울 수 있는 근거다.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** [min, max] 범위의 정수. */
function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** 평균 0, 대략 ±1 범위의 종 모양 잡음(균등난수 3개 합). */
function noise(rng) {
  return (rng() + rng() + rng() - 1.5) / 1.5;
}

/** 배열을 제자리에서 섞는다(Fisher–Yates). */
function shuffle(rng, items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** 값을 [lo, hi]로 자른다. */
function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

/* ------------------------------------------------------------------ *
 * 시각 계산 (KST)
 * ------------------------------------------------------------------ */

/**
 * 2026-<month>-<day> KST <hour>:<minute> → Date.
 *
 * 서버 로컬시간을 쓰지 않는다. 교육은 국내에서만 열리고, 앱의 집계 경계도
 * KST로 못박혀 있다(`lib/utils/kstDate.ts`). UTC로는 9시간을 뺀 시각이다.
 */
function kstTime(month, day, hour, minute) {
  return new Date(Date.UTC(YEAR, month - 1, day, hour - 9, minute, 0, 0));
}

/** `yyyy-MM-dd` (KST 달력 날짜). */
function dateString(month, day) {
  return `${YEAR}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 그 날 KST 23:59:59.999 — 등록부의 `expiresAt`과 같은 경계. */
function endOfKstDay(month, day) {
  return new Date(Date.UTC(YEAR, month - 1, day, 14, 59, 59, 999));
}

/* ------------------------------------------------------------------ *
 * 문제은행
 * ------------------------------------------------------------------ */

/**
 * 문제은행에서 {id, category}만 읽는다.
 *
 * id는 앱의 정규화와 같아야 한다 — `String(question_number)`
 * (`lib/services/questionsService.ts`). 다르면 관리자 화면이 문제 본문을 조인하지
 * 못하고 "(문제 데이터 없음)"으로 뜬다.
 */
function loadQuestions() {
  const path = join(HERE, "..", "public", "data", "questions_kor.json");
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    console.error(`문제 데이터를 읽지 못했습니다: ${path}`);
    console.error(String(err));
    process.exit(1);
  }

  const list = Array.isArray(raw) ? raw : (raw.questions ?? []);
  const questions = list
    .filter((q) => Number.isInteger(q?.question_number))
    .map((q) => ({
      id: String(q.question_number),
      category: typeof q.category === "string" ? q.category : "",
    }));

  if (questions.length === 0) {
    console.error("문제 데이터가 비어 있습니다 — 합성할 기준이 없습니다.");
    process.exit(1);
  }
  return questions;
}

/**
 * 문항별 오답 확률을 정한다 — 기준선 + 분야 가산치 + 문항 고유 잡음.
 *
 * 문항 고유 잡음을 넣는 이유: 같은 분야 안에서도 유난히 많이 틀리는 문항이
 * 있어야 "교육생이 틀린 문항" 목록이 의미를 갖는다. 분야 평균만 반영하면
 * 목록 상위가 특정 분야로만 채워져 한눈에 합성임이 보인다.
 */
function assignDifficulty(rng, questions) {
  const difficulty = new Map();
  for (const q of questions) {
    const bias = CATEGORY_BIAS[q.category] ?? 0;
    const p = BASE_WRONG_RATE + bias + noise(rng) * 0.16;
    difficulty.set(q.id, clamp(p, MIN_WRONG_RATE, MAX_WRONG_RATE));
  }
  return difficulty;
}

/* ------------------------------------------------------------------ *
 * 계획 세우기
 * ------------------------------------------------------------------ */

/** 결정적 회차 코드 — `MMDD-<랜덤6>`. 앱의 issueGroupCode와 같은 모양이다. */
function makeCode(rng, month, day) {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += SUFFIX_ALPHABET[Math.floor(rng() * SUFFIX_ALPHABET.length)];
  }
  return `${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}-${suffix}`;
}

/**
 * 시드로부터 회차 목록을 세운다.
 *
 * **난수를 꺼내는 순서가 계획을 결정한다.** `--remove`가 같은 코드를 얻으려면
 * 이 함수가 꺼내는 순서가 넣을 때와 완전히 같아야 하므로, 여기서는 코드와
 * 지정 출제 목록까지만 뽑고 학생별 풀이는 쓰기 단계에서 별도 PRNG로 만든다.
 */
function buildPlan(seed, questions, sessionPlan) {
  const rng = mulberry32(seed);
  const ids = questions.map((q) => q.id);

  // 짝(`pair`)이 같은 회차끼리 지정 출제 문항을 공유한다 — 사전·사후가 같은
  // 40문항을 풀어야 문항별 향상도를 읽을 수 있다. 먼저 나온 쪽이 뽑고 뒤쪽은
  // 그대로 쓴다(난수를 더 꺼내지 않으므로 뒤 회차의 코드도 흔들리지 않는다).
  const pairPicks = new Map();

  return sessionPlan.map((planEntry) => {
    const entry = { month: MONTH, ...planEntry };
    const code = makeCode(rng, entry.month, entry.day);

    // 지정 출제 회차는 전원이 같은 40문항을 푼다.
    let picks = [];
    if (entry.assigned) {
      const shared = entry.pair ? pairPicks.get(entry.pair) : undefined;
      if (shared) {
        picks = shared;
      } else {
        picks = shuffle(rng, [...ids])
          .slice(0, SESSION_SIZE)
          .sort((a, b) => Number(a) - Number(b));
        if (entry.pair) pairPicks.set(entry.pair, picks);
      }
    }

    return {
      ...entry,
      code,
      picks,
      date: dateString(entry.month, entry.day),
    };
  });
}

/* ------------------------------------------------------------------ *
 * 문서 만들기
 * ------------------------------------------------------------------ */

/**
 * 회차 하나의 답안 로그와 만족도 응답을 만든다.
 *
 * 답안 로그는 **세션당 문서 1개**이고, `items`에는 **실제로 답한 문항만** 담긴다
 * (`answerLogService.toAnswerLogItems`). 그래서 40문항을 다 풀지 못한 교육생은
 * items가 40개보다 적다 — 끝까지 푼 사람과 중간에 멈춘 사람을 섞는다.
 */
function buildSessionDocs(session, questions, difficulty, seed) {
  // 회차 코드로 시드를 갈라, 회차 하나를 고쳐도 다른 회차의 숫자가 흔들리지 않게 한다.
  let codeHash = 0;
  for (const ch of session.code) codeHash = (codeHash * 31 + ch.charCodeAt(0)) | 0;
  const rng = mulberry32((seed ^ codeHash) >>> 0);

  const ids = questions.map((q) => q.id);
  const answerLogs = [];
  const surveys = [];

  for (let i = 0; i < session.students; i += 1) {
    // 출제 문항 — 지정 출제 회차는 전원 동일, 그 외는 랜덤 40문항.
    const served =
      session.picks.length > 0
        ? [...session.picks]
        : shuffle(rng, [...ids]).slice(0, SESSION_SIZE);

    // 끝까지 푼 사람은 40문항 전부, 아니면 18~39문항에서 멈춘다.
    const answered = rng() < 0.78 ? served.length : randInt(rng, 18, served.length - 1);

    // 교육생별 실력 계수 — 1보다 크면 평균보다 많이 틀린다. 회차 계수(cohort)와
    // 곱해, 교육반 수준 차이 위에 개인차가 얹히게 한다.
    const ability = clamp(1 + noise(rng) * 0.42, 0.35, 1.9) * session.cohort;

    const items = [];
    for (let k = 0; k < answered; k += 1) {
      const q = served[k];
      const p = clamp((difficulty.get(q) ?? BASE_WRONG_RATE) * ability, 0.01, 0.95);
      items.push({ q, c: rng() >= p });
    }

    // 풀이 종료 시각.
    //
    // 사전·사후 회차는 시각 자체가 데이터의 일부다 — 강의 전 13:00, 강의 후
    // 16:30에 다 같이 시작해 각자 속도로 끝낸다. `phase`가 없는 회차(기본·추가·
    // 대량 세트)는 종전대로 교육 시간(10:00~16:59 KST) 전체에 흩뿌린다.
    const window = session.phase ? PHASE_WINDOW[session.phase] : undefined;
    const finishedAt = window
      ? // 분에 더하면 시간 경계를 넘겨도 Date.UTC가 알아서 넘긴다(16:30 + 40분 → 17:10).
        kstTime(
          session.month,
          session.day,
          window.hour,
          window.minute + randInt(rng, 0, window.spanMin),
        )
      : kstTime(session.month, session.day, randInt(rng, 10, 16), randInt(rng, 0, 59));

    answerLogs.push({
      items,
      createdAt: finishedAt,
      g: session.code,
    });

    // 만족도는 설문을 켠 회차에서만, 그리고 응답자 전원은 아니다(약 72%).
    if (session.survey && rng() < 0.72) {
      // 5가 항상 긍정인 척도다. 만족도는 대체로 높게 몰리므로 4~5 중심,
      // 소수의 3과 드문 2를 섞는다. 전원 5점이면 평균이 의미를 잃는다.
      //
      // `lean`은 그 문항만 더/덜 후하게 만든다. 다섯 문항이 모두 같은 분포면
      // 문항별 평균이 소수점 둘째 자리까지 붙어 버려서, 어느 문항이 약한지
      // 보여 주는 화면의 의미가 사라진다.
      // 1점은 드물게만 나온다. 아예 없으면 분포의 맨 왼쪽 칸이 항상 0이라
      // 응답 수백 건 규모에서는 그것대로 합성 티가 난다.
      //
      // 1점 추첨은 `lean`과 **분리한다**. 같은 난수에 얹으면 박하게 잡은
      // 문항에서 초과분이 전부 1점 칸으로 쏟아진다 — 지속 이용 의향(lean
      // -0.08)에서 1점이 8.7%까지 올랐다.
      // `lean`은 난수가 아니라 **경계값**에 더한다. 난수에서 빼면 양수 lean이
      // 꼬리 구간을 통째로 밀어내 2점이 한 건도 안 나온다(1점은 따로 뽑으므로
      // "1점은 있는데 2점은 없는" 분포가 된다).
      const rate = (lean = 0) => {
        if (rng() < 0.008) return 1;
        const r = rng();
        if (r < 0.46 + lean) return 5;
        if (r < 0.82 + lean * 0.5) return 4;
        if (r < 0.96) return 3;
        return 2;
      };

      // 문항별 성향: 쓰기 쉬움은 후하게, 계속 쓰겠다는 의향은 박하게 나온다.
      const ratings = {
        ease: rate(0.1),
        recall: rate(0.04),
        law: rate(0.06),
        reuse: rate(-0.08),
      };

      // 4번은 **운전면허 재취득 예정자만** 답하는 선택 문항이다. 보수교육
      // 수강생 대부분은 면허가 살아 있으므로 소수(약 24%)만 답한다.
      // 답하지 않으면 키 자체를 넣지 않는다(`parseRatings`가 그렇게 읽는다).
      if (rng() < 0.24) ratings.relicense = rate(-0.04);

      // 추가문항 — 보기 번호 1~5(거의 매일 / 주 1~3회 / 월 1~3회 /
      // 필요한 경우에만 / 이용할 계획 없음). 평균을 내지 않는 문항이라
      // 분포 모양만 그럴듯하면 된다. 실제로도 "필요할 때만"이 가장 두껍고
      // "계획 없음"은 드물다.
      const frequency = (() => {
        const r = rng();
        if (r < 0.08) return 1;
        if (r < 0.38) return 2;
        if (r < 0.64) return 3;
        if (r < 0.95) return 4;
        return 5;
      })();

      const comment = rng() < 0.28 ? COMMENTS[Math.floor(rng() * COMMENTS.length)] : "";

      surveys.push({
        g: session.code,
        ratings,
        frequency,
        // 설문은 교육 끝 무렵에 받는다 — 사전·사후 회차는 사후 평가를 마친
        // 뒤이므로 그 창(16:30~17:10)이 끝나고서 받는다.
        createdAt: window
          ? kstTime(
              session.month,
              session.day,
              window.hour,
              window.minute + window.spanMin + randInt(rng, 0, 40),
            )
          : kstTime(session.month, session.day, randInt(rng, 15, 16), randInt(rng, 0, 59)),
        ...(comment ? { comment } : {}),
      });
    }
  }

  return { answerLogs, surveys };
}

/* ------------------------------------------------------------------ *
 * 쓰기 / 지우기
 * ------------------------------------------------------------------ */

/** 모아 둔 쓰기를 BATCH_SIZE씩 커밋한다. */
async function commitWrites(db, writes, onProgress) {
  let done = 0;
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const chunk = writes.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    for (const w of chunk) {
      if (w.kind === "create") batch.create(w.ref, w.data);
      else batch.set(w.ref, w.data);
    }
    await batch.commit();
    done += chunk.length;
    onProgress?.(done, writes.length);
  }
  return done;
}

/** `g == code`인 문서를 배치로 지운다(`deleteByGroupCode`와 같은 방식). */
async function deleteByGroupCode(db, collection, code) {
  let deleted = 0;
  for (;;) {
    const snap = await db
      .collection(collection)
      .where("g", "==", code)
      .limit(BATCH_SIZE)
      .get();
    if (snap.empty) break;

    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    deleted += snap.size;
  }
  return deleted;
}

/* ------------------------------------------------------------------ *
 * 실행
 * ------------------------------------------------------------------ */

function parseSet(argv) {
  const arg = argv.find((a) => a.startsWith("--set="));
  const name = arg ? arg.slice("--set=".length) : "base";
  if (!SETS[name]) {
    console.error(`--set 값은 ${Object.keys(SETS).join(" / ")} 중 하나여야 합니다.`);
    process.exit(1);
  }
  return name;
}

function parseSeed(argv, defaultSeed) {
  const arg = argv.find((a) => a.startsWith("--seed="));
  if (!arg) return defaultSeed;
  const value = Number(arg.slice("--seed=".length));
  if (!Number.isInteger(value)) {
    console.error("--seed 값은 정수여야 합니다.");
    process.exit(1);
  }
  return value;
}

/**
 * 분야별·문항별 오답률을 출력한다(`--verbose`).
 *
 * 관리자 화면과 분야 차트에 **무엇이 뜰지** 쓰기 전에 눈으로 보는 용도다.
 * 상위 문항이 전부 한 분야로 쏠렸거나 오답률 100%가 줄줄이 나오면 합성 티가
 * 나므로, 넣기 전에 여기서 걸러낸다.
 */
function printBreakdown(sessions, questions) {
  const categoryById = new Map(questions.map((q) => [q.id, q.category]));
  const perQuestion = new Map();
  const perCategory = new Map();

  for (const s of sessions) {
    for (const log of s.docs.answerLogs) {
      for (const { q, c } of log.items) {
        const qs = perQuestion.get(q) ?? { attempts: 0, wrong: 0 };
        qs.attempts += 1;
        if (!c) qs.wrong += 1;
        perQuestion.set(q, qs);

        const cat = categoryById.get(q) ?? "(분류 없음)";
        const cs = perCategory.get(cat) ?? { attempts: 0, wrong: 0 };
        cs.attempts += 1;
        if (!c) cs.wrong += 1;
        perCategory.set(cat, cs);
      }
    }
  }

  const pct = (w, a) => (a > 0 ? Math.round((w / a) * 100) : 0);

  console.log("");
  console.log("분야별 오답률 (학습통계 분야 차트에 뜰 값):");
  [...perCategory.entries()]
    .sort((a, b) => b[1].wrong / b[1].attempts - a[1].wrong / a[1].attempts)
    .forEach(([cat, v]) => {
      const bar = "█".repeat(Math.round(pct(v.wrong, v.attempts) / 2));
      console.log(
        `  ${String(pct(v.wrong, v.attempts)).padStart(3)}%  ` +
          `(응답 ${String(v.attempts).padStart(4)}건)  ${bar} ${cat}`,
      );
    });

  // 관리자 화면의 "최소 응답 수"(MIN_ATTEMPTS_OPTIONS)를 올렸을 때 목록이 어떻게
  // 바뀌는지 같이 보여준다. 임계값이 낮으면 5/5·4/4 같은 저응답 문항이 상위를
  // 차지해 100%가 줄줄이 뜬다 — 랜덤 출제 데이터의 실제 모습이지만 발표에 쓰기엔
  // 분모가 빈약하다. 10건으로 올리면 지정 출제 회차 문항만 남아 분모가 두껍다.
  for (const minAttempts of [3, 10]) {
    const top = [...perQuestion.entries()]
      .filter(([, v]) => v.wrong > 0 && v.attempts >= minAttempts)
      .sort(
        (a, b) =>
          b[1].wrong / b[1].attempts - a[1].wrong / a[1].attempts ||
          b[1].attempts - a[1].attempts,
      );

    console.log("");
    console.log(
      `오답률 상위 12문항 — 최소 응답 ${minAttempts}건 ` +
        `(조건을 만족하는 문항 ${top.length}개):`,
    );
    for (const [id, v] of top.slice(0, 12)) {
      console.log(
        `  ${String(pct(v.wrong, v.attempts)).padStart(3)}%  ` +
          `${String(v.wrong).padStart(2)}/${String(v.attempts).padEnd(3)}  ` +
          `문제 ${String(id).padStart(4)}  ${categoryById.get(id) ?? ""}`,
      );
    }
  }

  // 문항당 응답 수 분포.
  //
  // **Top 50이 왜 얇은지가 여기서 보인다.** 분야별 응답 수는 수백~수천으로 커
  // 보이지만 그건 그 분야 문항 전체를 합친 값이고, 문항 하나가 받는 응답은
  // 훨씬 적다. 거기에 공개 집계(aggregate.mjs)는 최소 응답 1건에서 오답률
  // 내림차순으로 정렬하므로, 2/2=100%가 22/31=71%를 이긴다 — 분모가 작은
  // 문항이 구조적으로 상위를 차지한다(작은 표본이 극단값을 낸다).
  const attemptsList = [...perQuestion.values()].map((v) => v.attempts);
  const totalAttempts = attemptsList.reduce((n, a) => n + a, 0);
  const buckets = [
    ["1~2건", (a) => a <= 2],
    ["3~5건", (a) => a >= 3 && a <= 5],
    ["6~9건", (a) => a >= 6 && a <= 9],
    ["10~19건", (a) => a >= 10 && a <= 19],
    ["20건 이상", (a) => a >= 20],
  ];

  console.log("");
  console.log("문항당 응답 수 분포:");
  for (const [label, test] of buckets) {
    const n = attemptsList.filter(test).length;
    const share = Math.round((n / attemptsList.length) * 100);
    console.log(
      `  ${label.padEnd(10)} ${String(n).padStart(4)}개 문항  ` +
        `(${String(share).padStart(2)}%)  ${"▪".repeat(Math.round(share / 2))}`,
    );
  }
  console.log("");
  console.log(
    `응답이 1건이라도 있는 문항 ${perQuestion.size}개 · ` +
      `문항당 평균 ${(totalAttempts / attemptsList.length).toFixed(1)}건 · ` +
      `최대 ${Math.max(...attemptsList)}건`,
  );
}

/** 오답률 요약 — 예행연습에서 "그럴듯한지"를 눈으로 확인하는 용도. */
function summarize(sessions) {
  let attempts = 0;
  let wrong = 0;
  let logs = 0;
  let surveys = 0;
  for (const s of sessions) {
    logs += s.docs.answerLogs.length;
    surveys += s.docs.surveys.length;
    for (const log of s.docs.answerLogs) {
      attempts += log.items.length;
      wrong += log.items.filter((it) => !it.c).length;
    }
  }
  return { attempts, wrong, logs, surveys };
}

async function main() {
  const argv = process.argv.slice(2);
  const confirmed = argv.includes("--confirm");
  const removing = argv.includes("--remove");
  const setName = parseSet(argv);
  const set = SETS[setName];
  const seed = parseSeed(argv, set.defaultSeed);

  const questions = loadQuestions();
  const plan = buildPlan(seed, questions, set.plan ?? buildBulkPlan());

  // 예행연습은 **자격증명 없이** 돌아야 한다. 무엇이 들어갈지 눈으로 확인하는
  // 단계에서 서비스 계정 키를 요구하면, 키가 리포지토리 시크릿에만 있는
  // 환경에서는 미리 볼 방법이 없어진다.
  const { db, projectId } = confirmed
    ? initFirestore()
    : { db: null, projectId: "(미연결 — 예행연습)" };

  console.log(`프로젝트: ${projectId}`);
  console.log(`세트: ${setName} — ${set.label}`);
  console.log(`시드: ${seed}${seed === set.defaultSeed ? " (기본)" : ""}`);
  console.log(`문제은행: ${questions.length}문항`);
  console.log("");

  /* ---------------- 지우기 ---------------- */
  if (removing) {
    console.log(`되돌릴 회차 ${plan.length}건:`);
    for (const s of plan) console.log(`  ${s.date}  ${s.code}  ${s.branch}`);
    console.log("");

    if (!confirmed) {
      console.log("예행연습입니다 — 아무것도 지우지 않았습니다.");
      console.log("실제로 지우려면 --confirm 을 붙여 다시 실행하세요.");
      console.log("");
      console.log("주의: 넣을 때 --seed 를 바꿨다면 지울 때도 같은 값을 줘야 합니다.");
      return;
    }

    let logs = 0;
    let surveys = 0;
    let removed = 0;
    for (const s of plan) {
      // 등록부를 먼저 지운다 — 지우는 중에 들어온 설문 응답이 "등록되지 않은
      // 회차"로 거부되게 해서, 지운 뒤에 응답이 새로 남지 않게 한다(deleteSession과 동일).
      const ref = db.collection(SESSIONS).doc(s.code);
      const snap = await ref.get();
      if (snap.exists) {
        await ref.delete();
        removed += 1;
      }
      surveys += await deleteByGroupCode(db, SURVEY_RESPONSES, s.code);
      logs += await deleteByGroupCode(db, ANSWER_LOGS, s.code);
      console.log(`  ${s.code} 정리 완료`);
    }

    console.log("");
    console.log(`삭제 완료 — 회차 ${removed}건, 답안 로그 ${logs}건, 만족도 ${surveys}건`);
    console.log("");
    console.log("aggregate 워크플로를 다시 켜고 수동 실행(Run workflow)해 공개 집계를");
    console.log("실제 데이터 기준으로 되돌리세요.");
    return;
  }

  /* ---------------- 넣기 ---------------- */
  const difficulty = assignDifficulty(mulberry32(seed ^ 0x5f3759df), questions);

  const sessions = plan.map((s) => ({
    ...s,
    docs: buildSessionDocs(s, questions, difficulty, seed),
  }));

  console.log("합성할 회차:");
  for (const s of sessions) {
    const { answerLogs, surveys } = s.docs;
    const attempts = answerLogs.reduce((n, l) => n + l.items.length, 0);
    const wrong = answerLogs.reduce((n, l) => n + l.items.filter((i) => !i.c).length, 0);
    const pct = attempts > 0 ? Math.round((wrong / attempts) * 100) : 0;
    console.log(
      `  ${s.date}  ${s.code}  응답 ${String(answerLogs.length).padStart(2)}건` +
        `  오답률 ${String(pct).padStart(2)}%` +
        `  설문 ${String(surveys.length).padStart(2)}건` +
        `${s.picks.length > 0 ? "  [지정출제]" : ""}  ${s.branch}`,
    );
  }

  const total = summarize(sessions);
  const docCount = sessions.length + total.logs + total.surveys;
  console.log("");
  console.log(
    `합계 — 회차 ${sessions.length}건, 답안 로그 ${total.logs}건, 만족도 ${total.surveys}건` +
      ` (문서 ${docCount}개)`,
  );
  console.log(
    `전체 응답 ${total.attempts}건 중 오답 ${total.wrong}건 — 오답률 ` +
      `${Math.round((total.wrong / total.attempts) * 100)}%`,
  );

  if (argv.includes("--verbose")) printBreakdown(sessions, questions);

  if (!confirmed) {
    console.log("");
    console.log("예행연습입니다 — 아무것도 쓰지 않았습니다.");
    console.log("실제로 넣으려면 --confirm 을 붙여 다시 실행하세요.");
    console.log("");
    console.log("─────────────────────────────────────────────────────────────");
    console.log("넣기 전에: aggregate 워크플로를 멈추세요.");
    console.log("");
    console.log("  이 데이터는 합성한 값입니다. aggregate.yml이 매일 KST 06:00에");
    console.log("  answer_logs 전체를 집계해 aggregates.json을 발행하고, 그 파일이");
    console.log("  교육생 화면의 '전체 사용자 오답률'에 그대로 뜹니다. 멈추지 않으면");
    console.log("  다음 아침에 합성된 숫자가 실제 교육생 통계로 올라갑니다.");
    console.log("");
    console.log("  GitHub → Actions → aggregate → ⋯ → Disable workflow");
    console.log("");
    console.log("  발표가 끝나면 --remove --confirm 으로 되돌리고 다시 켜세요.");
    console.log("─────────────────────────────────────────────────────────────");
    return;
  }

  const writes = [];
  for (const s of sessions) {
    writes.push({
      kind: "create",
      ref: db.collection(SESSIONS).doc(s.code),
      data: {
        branch: s.branch,
        survey: s.survey,
        createdAt: admin.firestore.Timestamp.fromDate(kstTime(s.month, s.day, 9, 10)),
        expiresAt: admin.firestore.Timestamp.fromDate(endOfKstDay(s.month, s.day)),
        // 등록부의 응답 수는 실제로 넣는 만족도 문서 수와 맞춘다.
        surveyCount: s.docs.surveys.length,
        date: s.date,
        ...(s.picks.length > 0 ? { picks: s.picks } : {}),
      },
    });

    for (const log of s.docs.answerLogs) {
      writes.push({
        kind: "set",
        ref: db.collection(ANSWER_LOGS).doc(),
        data: {
          items: log.items,
          createdAt: admin.firestore.Timestamp.fromDate(log.createdAt),
          g: log.g,
        },
      });
    }

    for (const sv of s.docs.surveys) {
      writes.push({
        kind: "set",
        ref: db.collection(SURVEY_RESPONSES).doc(),
        data: {
          g: sv.g,
          ratings: sv.ratings,
          // `recordSurveyResponse`가 쓰는 문서와 같은 모양이어야 관리자 화면의
          // 추가문항 집계가 이 응답도 센다.
          frequency: sv.frequency,
          createdAt: admin.firestore.Timestamp.fromDate(sv.createdAt),
          ...(sv.comment ? { comment: sv.comment } : {}),
        },
      });
    }
  }

  console.log("");
  console.log(`문서 ${writes.length}개를 씁니다...`);
  const written = await commitWrites(db, writes, (done, all) =>
    console.log(`  ${done}/${all}`),
  );
  console.log(`쓰기 완료: ${written}개`);
  console.log("");
  console.log("회차 코드 (관리자 화면 조회용):");
  for (const s of sessions) console.log(`  ${s.date}  ${s.code}`);
  console.log("");
  console.log("되돌리기: node seed-demo-stats.mjs --remove --confirm" +
    (setName === "base" ? "" : ` --set=${setName}`) +
    (seed === set.defaultSeed ? "" : ` --seed=${seed}`));
}

main().catch((err) => {
  console.error("실패:", err);
  process.exit(1);
});
