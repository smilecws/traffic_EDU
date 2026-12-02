// Firestore 문서 수 확인 도구 (독립 Node 스크립트, 사람이 직접 실행) — 읽기 전용
//
// 관리자 화면의 조회가 Firestore 읽기를 얼마나 쓰는지 가늠할 때 쓴다.
// 오답 통계·달력·만족도 조회는 범위 안의 문서를 전부 읽으므로, 여기 나오는
// 건수가 곧 그 조회 한 번의 읽기 수다(예: "전체 기간" 통계 = answer_logs 전체).
//
// 개수만 세고(count 집계) 문서 내용은 읽지 않는다. count 집계는 1,000건당
// 읽기 1회로 과금되어 거의 비용이 없다. 아무것도 쓰거나 지우지 않는다.
//
//   node count-docs.mjs
//
// 인증은 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)로만 한다.

import admin from "firebase-admin";
import { countDocs, initFirestore } from "./firestore-admin.mjs";

const COLLECTIONS = ["answer_logs", "survey_responses", "sessions", "question_sets"];

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 지금 기준 KST 오늘 0시와 이번 달 1일 0시(UTC Date). */
function kstStarts(now = Date.now()) {
  const kst = new Date(now + KST_OFFSET_MS);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth();
  const d = kst.getUTCDate();
  return {
    today: new Date(Date.UTC(y, m, d) - KST_OFFSET_MS),
    month: new Date(Date.UTC(y, m, 1) - KST_OFFSET_MS),
  };
}

async function countSince(db, collection, since) {
  const snap = await db
    .collection(collection)
    .where("createdAt", ">=", admin.firestore.Timestamp.fromDate(since))
    .count()
    .get();
  return snap.data().count;
}

async function main() {
  const { db, projectId } = initFirestore();
  const { today, month } = kstStarts();

  console.log(`프로젝트: ${projectId}`);
  console.log("");
  for (const name of COLLECTIONS) {
    console.log(`${name.padEnd(18)} 전체 ${await countDocs(db, name)}건`);
  }

  console.log("");
  console.log(`answer_logs 이번 달(KST) ${await countSince(db, "answer_logs", month)}건`);
  console.log(`answer_logs 오늘(KST)    ${await countSince(db, "answer_logs", today)}건`);
}

main().catch((err) => {
  console.error("실패:", err instanceof Error ? err.message : err);
  process.exit(1);
});
