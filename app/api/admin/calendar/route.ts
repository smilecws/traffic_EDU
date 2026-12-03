import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifySessionValue } from "@/lib/server/adminAuth";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import {
  listSessionsInRange,
  type SessionRecord,
} from "@/lib/server/sessionRegistry";
import { isValidMonth, kstMonthBoundary } from "@/lib/utils/kstDate";

/**
 * 관리자 전용 — 한 달치 "회차가 있었던 날" 달력.
 *
 * **회차 등록부**(`sessions`)에서 그 달에 발급된 회차를 읽고, 회차마다
 * `answer_logs`의 응답 수를 **count() 집계**로 센다. 발급만 되고 응답이 0건인
 * 회차도 0건으로 뜬다. 교육반 이름(한글)도 등록부에만 있다.
 *
 * 예전에는 그 달의 `answer_logs`를 문서째 전부 읽어 날짜·회차별로 셌다.
 * Firestore는 돌려받은 문서 1개를 읽기 1회로 세므로, 11월처럼 기록이 2천 건이면
 * 달을 넘길 때마다 읽기 2천 회가 들었다. count()는 일치하는 색인 항목 1,000개당
 * 읽기 1회라서 이제 **회차 수만큼**(회차당 보통 1회)만 든다. 기록이 쌓여도
 * 늘지 않는다.
 *
 * 대신 두 가지는 더 보이지 않는다.
 *  - 회차 코드 없이 들어온 응답 수(`untagged`는 항상 0)
 *  - 등록부에 없는 코드(옛 회차·주소에 임의로 붙인 값) — 회차는 모두 등록부로
 *    발급되므로 실제 교육 회차가 빠지지는 않는다.
 *
 * `g` 단일 필드 자동 색인으로 처리되어 추가 색인이 필요 없다.
 *
 * GET /api/admin/calendar?month=2026-11
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 하루치 집계. */
interface DayAccumulator {
  /** 회차 코드 → 응답 세션 수와 교육반 이름 */
  groups: Map<string, { sessions: number; branch: string }>;
  /**
   * 회차 코드가 없는 세션 수. 로그를 훑지 않으므로 더는 세지 않는다(항상 0).
   * 응답 형태를 유지하려고 필드만 남긴다.
   */
  untagged: number;
}

export async function GET(request: NextRequest) {
  if (!verifySessionValue(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const month = request.nextUrl.searchParams.get("month") ?? "";
  if (!isValidMonth(month)) {
    return NextResponse.json(
      { error: "월 형식이 올바르지 않습니다(yyyy-MM)." },
      { status: 400 },
    );
  }

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json(
      {
        error:
          "서버에 FIREBASE_SERVICE_ACCOUNT가 설정되지 않아 조회할 수 없습니다.",
      },
      { status: 503 },
    );
  }

  // 1) 그 달에 발급된 회차 — 달력에 뜨는 날짜와 반 이름은 여기서 나온다.
  let registered: SessionRecord[];
  try {
    registered = await listSessionsInRange(
      db,
      kstMonthBoundary(month, "start"),
      kstMonthBoundary(month, "end"),
    );
  } catch {
    return NextResponse.json(
      { error: "달력을 불러오지 못했습니다." },
      { status: 500 },
    );
  }

  // 2) 회차별 응답 수 — 문서를 내려받지 않고 count() 집계로만 센다.
  //    집계 쿼리는 일치하는 색인 항목 1,000개당 읽기 1회(최소 1회)라서,
  //    한 회차 수십 건이면 회차마다 읽기 1회다. 실패한 회차는 0건으로 둔다.
  const counts = await Promise.all(
    registered.map(async (session) => {
      try {
        const agg = await db
          .collection("answer_logs")
          .where("g", "==", session.code)
          .count()
          .get();
        return agg.data().count;
      } catch {
        return 0;
      }
    }),
  );

  const byDate = new Map<string, DayAccumulator>();
  registered.forEach((session, index) => {
    const acc = byDate.get(session.date) ?? { groups: new Map(), untagged: 0 };
    acc.groups.set(session.code, {
      sessions: counts[index],
      branch: session.branch,
    });
    byDate.set(session.date, acc);
  });

  const days = [...byDate.entries()]
    .map(([date, acc]) => ({
      date,
      sessions: [...acc.groups.values()].reduce((a, g) => a + g.sessions, 0),
      untagged: acc.untagged,
      // 세션 수 많은 회차부터 — 교육 회차가 위로 오고 자잘한 건 아래로
      groups: [...acc.groups.entries()]
        .map(([code, g]) => ({
          code,
          sessions: g.sessions,
          branch: g.branch,
          registered: true,
        }))
        .sort((a, b) => b.sessions - a.sessions || a.code.localeCompare(b.code)),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json(
    { month, days, truncated: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}
