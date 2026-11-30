// 면허시험 순서 페이지 변경 감시 (독립 Node 스크립트, GitHub Action이 실행)
//
// https://www.safedriving.or.kr/dtGuide/selectDtGuide01.do 의 본문을 텍스트 줄 단위로
// 뽑아 이전 상태(exam-order-state.json)와 비교한다. 우리 앱의
// lib/data/licenseExamSteps.ts (app/guide/exam-order) 가 이 내용을 옮겨 적은 것이므로,
// 원문이 바뀌면 앱 쪽도 고쳐야 한다.
// 줄 추출·비교는 check-prep-guide.mjs 의 것을 재사용한다(본문 시작 표식만 다르다).
//
// 사용법:
//   node check-exam-order.mjs [이전상태.json]
// 출력:
//   exam-order-state.json — 이번 조회 결과(조회에 성공하면 항상 기록)
//   exam-order-changes.md — 변경이 있을 때만 기록(사람이 읽을 diff)
// 종료 코드:
//   0 변경 없음 / 0 변경 있음(exam-order-changes.md 존재로 구분) / 1 조회·파싱 실패

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractLines, diffLines } from "./check-prep-guide.mjs";

export const PAGE_URL =
  "https://www.safedriving.or.kr/dtGuide/selectDtGuide01.do";

/** 이 페이지의 본문은 `<!-- s : contents-->` ~ `<!-- e : contents-->` 사이다. */
export const START_MARK = "<!-- s : contents-->";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 사람이 읽을 변경 요약(Markdown)을 만든다. */
export function renderChanges({ added, removed }) {
  const lines = [
    "한국도로교통공단 **면허시험 순서** 페이지에 변경이 감지되었습니다.",
    "",
    `출처: ${PAGE_URL}`,
    "",
  ];
  if (removed.length > 0) {
    lines.push("## 사라지거나 바뀌기 전 내용", "");
    for (const l of removed) lines.push(`- ${l}`);
    lines.push("");
  }
  if (added.length > 0) {
    lines.push("## 새로 생기거나 바뀐 내용", "");
    for (const l of added) lines.push(`- ${l}`);
    lines.push("");
  }
  lines.push(
    "> 앱의 면허시험 순서(`lib/data/licenseExamSteps.ts`)가 이 페이지를 옮겨 적은 것입니다.",
    "> 원문을 열어 확인하고 단계·준비물·재응시 규정이 달라졌다면 앱에도 반영하세요.",
  );
  return lines.join("\n");
}

async function fetchPage() {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(PAGE_URL, {
        headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9" },
        redirect: "follow",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      console.error(`조회 실패(${attempt}/${MAX_ATTEMPTS}): ${err.message}`);
      if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
    }
  }
  throw lastErr;
}

async function main() {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const outStatePath = join(scriptDir, "..", "exam-order-state.json");
  const outChangesPath = join(scriptDir, "..", "exam-order-changes.md");
  const prevPath = process.argv[2];

  const lines = extractLines(await fetchPage(), START_MARK);

  // 본문을 못 뽑으면 조회 실패로 본다. 에러·차단 페이지를 "내용 전부 삭제"로
  // 오인해 거짓 알림을 보내는 것을 막는다.
  if (lines.length === 0) {
    console.error(
      "본문을 파싱하지 못했습니다. 페이지 구조 변경 또는 차단 응답으로 보입니다.",
    );
    process.exit(1);
  }

  const state = {
    checkedAt: new Date().toISOString(),
    source: PAGE_URL,
    count: lines.length,
    lines,
  };
  writeFileSync(outStatePath, JSON.stringify(state, null, 2) + "\n", "utf8");
  console.log(`본문 ${lines.length}줄 파싱 완료`);

  if (!prevPath || !existsSync(prevPath)) {
    console.log("이전 상태가 없습니다 — 최초 실행으로 보고 기준선만 기록합니다.");
    return;
  }

  let prev;
  try {
    prev = JSON.parse(readFileSync(prevPath, "utf8"));
  } catch {
    console.log("이전 상태를 읽지 못했습니다 — 기준선을 새로 기록합니다.");
    return;
  }

  const diff = diffLines(Array.isArray(prev.lines) ? prev.lines : [], lines);
  if (diff.added.length === 0 && diff.removed.length === 0) {
    console.log("변경 없음.");
    return;
  }
  writeFileSync(outChangesPath, renderChanges(diff) + "\n", "utf8");
  console.log(`변경 감지 — 추가 ${diff.added.length} / 삭제 ${diff.removed.length}`);
}

// 테스트에서 import 할 때는 실행하지 않는다.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error("감시 실패:", err);
    process.exit(1);
  });
}
