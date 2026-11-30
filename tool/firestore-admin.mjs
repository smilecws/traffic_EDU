// Firestore 관리 스크립트 공용 모듈 (독립 Node, 앱 코드와 공유하지 않음)
//
// 되돌릴 수 없는 삭제를 여러 스크립트가 각자 구현하면 한쪽만 고쳐지는 일이
// 생긴다. 인증·세기·비우기를 여기 한 군데 두고 스크립트는 "무엇을" 지울지만
// 정한다.

import admin from "firebase-admin";

/** 한 배치에 지울 문서 수. Firestore 배치 쓰기 상한(500)을 넘지 않는다. */
const BATCH_SIZE = 400;

/**
 * 서비스 계정 자격증명을 환경변수에서 읽는다.
 * 실패하면 메시지를 내고 프로세스를 끝낸다(스크립트 전용 동작).
 */
export function loadCredential() {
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

/** 자격증명으로 앱을 초기화하고 Firestore 핸들과 프로젝트 id를 돌려준다. */
export function initFirestore() {
  const serviceAccount = loadCredential();
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  return {
    db: admin.firestore(),
    projectId: serviceAccount.project_id ?? "(알 수 없음)",
  };
}

/** 컬렉션의 문서 수. */
export async function countDocs(db, collection) {
  const snap = await db.collection(collection).count().get();
  return snap.data().count;
}

/**
 * 컬렉션을 배치로 나눠 비운다.
 *
 * 한 번에 전부 받아 두지 않고 매번 앞에서 BATCH_SIZE개만 집어 삭제하므로,
 * 문서가 많아도 메모리가 늘지 않는다.
 *
 * @param onProgress 누적 삭제 건수를 받는 콜백(선택).
 */
export async function deleteCollection(db, collection, onProgress) {
  let deleted = 0;
  for (;;) {
    const snapshot = await db.collection(collection).limit(BATCH_SIZE).get();
    if (snapshot.empty) break;

    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    deleted += snapshot.size;
    onProgress?.(deleted);
  }
  return deleted;
}
