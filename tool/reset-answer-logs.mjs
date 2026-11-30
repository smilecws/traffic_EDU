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
// 인증은 환경변수 FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON 문자열)로만 한다.

import admin from "firebase-admin";

/** 한 배치에 지울 문서 수. Firestore 배치 쓰기 상한(500)을 넘지 않는다. */
const BATCH_SIZE = 400;

const COLLECTION = "answer_logs";

function loadCredential() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.error(
      "FIREBASE_SERVICE_ACCOUNT 환경변수가 없습니다. 서비스 계정 JSON 문자열을 설정하세요.",
    );
    process.exit(1);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT 값이 올바른 JSON이 아닙니다.");
    process.exit(1);
  }
  return parsed;
}

/**
 * 컬렉션을 배치로 나눠 비운다.
 * 한 번에 전부 받아 두지 않고 매번 앞에서 BATCH_SIZE개만 집어 삭제하므로,
 * 문서가 많아도 메모리가 늘지 않는다.
 */
async function deleteAll(db) {
  let deleted = 0;
  for (;;) {
    const snapshot = await db.collection(COLLECTION).limit(BATCH_SIZE).get();
    if (snapshot.empty) break;

    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    deleted += snapshot.size;
    console.log(`  ${deleted}건 삭제...`);
  }
  return deleted;
}

async function main() {
  const confirmed = process.argv.includes("--confirm");
  const serviceAccount = loadCredential();

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  const db = admin.firestore();

  const projectId = serviceAccount.project_id ?? "(알 수 없음)";
  const { count } = (await db.collection(COLLECTION).count().get()).data();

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
  const deleted = await deleteAll(db);
  console.log(`삭제 완료: ${deleted}건`);
  console.log("");
  console.log("이어서 `npm run aggregate`를 실행해 aggregates.json을 갱신하세요.");
}

main().catch((err) => {
  console.error("초기화 실패:", err);
  process.exit(1);
});
