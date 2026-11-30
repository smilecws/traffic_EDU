// 익명 답안 로그 초기화 도구 (독립 Node 스크립트, 사람이 직접 실행)
//
// answer_logs(Firestore, 익명) 컬렉션을 전부 삭제한다. 문제 세트를 교체해
// 같은 questionId가 다른 문제를 가리키게 됐을 때, 오답률 집계를 처음부터
// 다시 쌓기 위한 도구다.
//
// **되돌릴 수 없다.** 그래서 기본 동작은 세어 보기만 하는 예행연습이고,
// 실제 삭제는 --confirm 을 붙여야 한다.
//
//   node reset-answer-logs.mjs            # 몇 건이 지워질지만 출력
//   node reset-answer-logs.mjs --confirm  # 실제 삭제
//
// 삭제 후에는 aggregate.mjs를 다시 돌려 aggregates.json을 비운 상태로
// 갱신해야 한다(그러지 않으면 화면이 옛 Top 50을 계속 보여준다).
//
// 출제 세트·회차 등록부는 reset-registry.mjs가 맡는다.
//
// 인증은 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)로만 한다.

import {
  countDocs,
  deleteCollection,
  initFirestore,
} from "./firestore-admin.mjs";

const COLLECTION = "answer_logs";

async function main() {
  const confirmed = process.argv.includes("--confirm");
  const { db, projectId } = initFirestore();

  const count = await countDocs(db, COLLECTION);

  console.log(`프로젝트: ${projectId}`);
  console.log(`컬렉션: ${COLLECTION} — 현재 ${count}건`);

  if (!confirmed) {
    console.log("");
    console.log("예행연습입니다 — 아무것도 지우지 않았습니다.");
    console.log("실제로 지우려면 --confirm 을 붙여 다시 실행하세요.");
    return;
  }

  if (count === 0) {
    console.log("이미 비어 있습니다.");
    return;
  }

  console.log("");
  console.log(`${count}건을 삭제합니다...`);
  const deleted = await deleteCollection(db, COLLECTION, (n) =>
    console.log(`  ${n}건 삭제...`),
  );
  console.log(`삭제 완료: ${deleted}건`);
  console.log("");
  console.log("이어서 `npm run aggregate`를 실행해 aggregates.json을 갱신하세요.");
}

main().catch((err) => {
  console.error("초기화 실패:", err);
  process.exit(1);
});
