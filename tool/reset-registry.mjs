// 출제 세트·회차 등록부 초기화 도구 (독립 Node 스크립트, 사람이 직접 실행)
//
// 다음 컬렉션을 전부 삭제한다.
//   question_sets     교수자가 골라 둔 출제 세트 보관함
//   sessions          발급된 회차 등록부(QR)
//   survey_responses  회차별 만족도 응답
//
// 왜 필요한가: 세트와 회차는 출제 문제를 **문제번호 값으로** 박아 둔다
// (`picks`). 문제 세트를 교체하면 같은 번호가 다른 문제를 가리키게 되므로,
// 예전에 고른 목록은 엉뚱한 문제를 출제한다.
//
// survey_responses까지 지우는 이유: 회차 문서를 지우면 그 회차의 만족도 응답은
// 어디에도 묶이지 않는 고아 문서가 된다(앱의 deleteSession도 같이 지운다).
//
// answer_logs는 여기서 건드리지 않는다 — reset-answer-logs.mjs가 전량 비운다.
// 둘을 같이 돌리면 앱의 회차 연쇄 삭제와 같은 결과가 된다.
//
// **되돌릴 수 없다.** 그래서 기본 동작은 세어 보기만 하는 예행연습이고,
// 실제 삭제는 --confirm 을 붙여야 한다.
//
//   node reset-registry.mjs            # 몇 건이 지워질지만 출력
//   node reset-registry.mjs --confirm  # 실제 삭제
//
// 인증은 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)로만 한다.

import {
  countDocs,
  deleteCollection,
  initFirestore,
} from "./firestore-admin.mjs";

/** 지울 컬렉션 — 설명은 예행연습 출력에 그대로 쓴다. */
const TARGETS = [
  { name: "question_sets", label: "출제 세트 보관함" },
  { name: "sessions", label: "발급된 회차(QR)" },
  { name: "survey_responses", label: "만족도 응답" },
];

async function main() {
  const confirmed = process.argv.includes("--confirm");
  const { db, projectId } = initFirestore();

  console.log(`프로젝트: ${projectId}`);
  console.log("");

  const counts = [];
  for (const target of TARGETS) {
    const count = await countDocs(db, target.name);
    counts.push({ ...target, count });
    console.log(`  ${target.name.padEnd(18)} ${String(count).padStart(6)}건  ${target.label}`);
  }

  const total = counts.reduce((sum, t) => sum + t.count, 0);
  console.log("");

  if (!confirmed) {
    console.log(`합계 ${total}건이 삭제 대상입니다.`);
    console.log("예행연습입니다 — 아무것도 지우지 않았습니다.");
    console.log("실제로 지우려면 --confirm 을 붙여 다시 실행하세요.");
    return;
  }

  if (total === 0) {
    console.log("이미 비어 있습니다.");
    return;
  }

  console.log(`합계 ${total}건을 삭제합니다...`);
  for (const target of counts) {
    if (target.count === 0) {
      console.log(`  ${target.name}: 건너뜀(0건)`);
      continue;
    }
    const deleted = await deleteCollection(db, target.name);
    console.log(`  ${target.name}: ${deleted}건 삭제`);
  }

  console.log("");
  console.log("삭제 완료.");
  console.log("answer_logs는 `npm run reset-answer-logs -- --confirm`으로 따로 비우고,");
  console.log("이어서 `npm run aggregate`로 aggregates.json을 갱신하세요.");
}

main().catch((err) => {
  console.error("초기화 실패:", err);
  process.exit(1);
});
