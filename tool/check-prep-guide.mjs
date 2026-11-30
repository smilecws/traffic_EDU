// 면허시험 준비물 가이드 변경 감시 (독립 Node 스크립트, GitHub Action이 실행)
//
// https://www.safedriving.or.kr/dtGuide/selectDtGuide17.do 의 본문(수수료·준비물·
// 주의사항·접수 방법)을 텍스트 줄 단위로 뽑아 이전 상태(prep-guide-state.json)와
// 비교한다. 우리 앱의 app/guide/prep/page.tsx 가 이 내용을 옮겨 적은 것이므로,
// 원문이 바뀌면 앱 쪽도 고쳐야 한다.
//
// 사용법:
//   node check-prep-guide.mjs [이전상태.json]
// 출력:
//   prep-guide-state.json — 이번 조회 결과(조회에 성공하면 항상 기록)
//   prep-changes.md       — 변경이 있을 때만 기록(사람이 읽을 diff)
// 종료 코드:
//   0 변경 없음 / 0 변경 있음(prep-changes.md 존재로 구분) / 1 조회·파싱 실패

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PAGE_URL =
  "https://www.safedriving.or.kr/dtGuide/selectDtGuide17.do";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;

/** 본문 영역의 시작·끝 표식. 머리글·바닥글·배너 변경에 반응하지 않게 한다. */
const START_MARK = '<div class="conts-detail-wrap">';
const END_MARK = "<!-- e : contents-->";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ENTITIES = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

function decodeEntities(text) {
  return text
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

/**
 * 페이지 HTML에서 본문만 잘라 의미 있는 텍스트 줄 목록으로 만든다.
 * 스타일·스크립트·주석과 공백 차이는 무시한다(오탐 방지).
 * 본문 표식을 못 찾으면 빈 배열 — 호출자가 조회 실패로 다룬다.
 */
export function extractLines(html, startMark = START_MARK) {
  const start = html.indexOf(startMark);
  if (start === -1) return [];
  const end = html.indexOf(END_MARK, start);
  const body = html.slice(start, end === -1 ? undefined : end);

  const text = body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    // 블록 경계는 줄바꿈으로 바꿔 항목이 한 줄로 뭉치지 않게 한다.
    .replace(/<\/?(div|dl|dt|dd|ul|ol|li|p|br|tr|table|tbody|button|nav)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "");

  return decodeEntities(text)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0);
}

/** 이전/현재 줄 목록을 비교해 추가·삭제된 줄을 구한다(중복 줄은 개수까지 센다). */
export function diffLines(before, after) {
  const count = (arr) => {
    const m = new Map();
    for (const l of arr) m.set(l, (m.get(l) ?? 0) + 1);
    return m;
  };
  const b = count(before);
  const a = count(after);

  const added = [];
  const removed = [];
  for (const [line, n] of a) {
    for (let i = 0; i < n - (b.get(line) ?? 0); i++) added.push(line);
  }
  for (const [line, n] of b) {
    for (let i = 0; i < n - (a.get(line) ?? 0); i++) removed.push(line);
  }
  return { added, removed };
}

/** 사람이 읽을 변경 요약(Markdown)을 만든다. */
export function renderChanges({ added, removed }) {
  const lines = [
    "한국도로교통공단 **면허시험 준비물 가이드** 페이지에 변경이 감지되었습니다.",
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
    "> 앱의 준비물 가이드(`app/guide/prep/page.tsx`)가 이 페이지를 옮겨 적은 것입니다.",
    "> 원문을 열어 확인하고 수수료·준비물·접수 방법이 달라졌다면 앱에도 반영하세요.",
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
  const outStatePath = join(scriptDir, "..", "prep-guide-state.json");
  const outChangesPath = join(scriptDir, "..", "prep-changes.md");
  const prevPath = process.argv[2];

  const lines = extractLines(await fetchPage());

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
