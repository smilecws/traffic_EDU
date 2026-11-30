// Firebase 초기화 — Firestore 전용(익명 통계 로그).
// 환경변수가 없어도 import 시점에 throw하지 않도록 lazy하게 초기화한다.
import { getApps, getApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** Firebase가 설정되어 있는지(필수 키 존재) 여부. */
export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

/**
 * 로컬 Firestore 에뮬레이터 주소(`host:port`) — 개발 전용.
 *
 * `.env.local`에 `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`을 두면
 * 브라우저 쓰기가 실제 프로젝트가 아닌 에뮬레이터로 간다. 프로덕션에는 이
 * 변수를 두지 않으므로 빈 값이고, 평소 경로는 그대로다.
 */
function emulatorHost(): string | null {
  return process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || null;
}

let app: FirebaseApp | null = null;
let db: Firestore | null = null;

/** 단일 FirebaseApp 인스턴스를 lazy하게 확보한다 (반복 initializeApp 금지). */
function getAppInstance(): FirebaseApp {
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }
  return app;
}

/**
 * Firestore 인스턴스를 lazy하게 반환한다.
 * 환경변수가 없으면 null을 반환한다 (서비스 레이어에서 best-effort 처리).
 */
export function getDb(): Firestore | null {
  if (!isFirebaseConfigured()) return null;
  if (!db) {
    db = getFirestore(getAppInstance());
    // 에뮬레이터 연결은 첫 사용 전에 한 번만 해야 한다 — db를 캐시하기
    // 직전인 이 자리가 그 조건을 만족한다.
    const host = emulatorHost();
    if (host) {
      const [hostname, port] = host.split(":");
      connectFirestoreEmulator(db, hostname, Number(port) || 8080);
    }
  }
  return db;
}
