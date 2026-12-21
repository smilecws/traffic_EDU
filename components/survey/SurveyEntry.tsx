"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, MessageSquareHeart } from "lucide-react";
import {
  getSurveyStateServerSnapshot,
  getSurveyStateSnapshot,
  subscribeSurveyState,
} from "@/lib/services/surveyService";
import { IconTile, tileSurfaceStyles } from "@/components/shared/IconTile";
import { OptionRow } from "@/components/shared/OptionRow";

const iconProps = { size: 24, strokeWidth: 1.5 } as const;

/**
 * 응답 완료 행 — 다른 행들과 같은 분류 색 면(teal)으로 칠해 홈 화면에서 튀지 않게 한다.
 * 누를 수 없다는 건 화살표(›)가 없고 글자를 흐리게 둔 것으로 드러낸다.
 */
const doneRowStyles = `flex w-full items-center gap-3 rounded-2xl p-4 text-left ${tileSurfaceStyles.teal}`;

/**
 * 홈 화면의 만족도 조사 입구.
 *
 * 설문이 켜진 회차 QR로 들어온 기기에서만 나타난다. 그 밖에는 null —
 * 일반 사용자의 홈 화면은 전과 완전히 같다.
 *
 * 응답을 마친 뒤에는 **버튼을 지우지 않고** 비활성 상태로 남긴다. 사라지면
 * 응답한 사람은 "원래 없던 건가?" 하고 헷갈리고, 강사도 설문이 꺼진 건지
 * 응답이 된 건지 구분할 수 없다.
 */
export function SurveyEntry() {
  const router = useRouter();
  const { code, done } = useSyncExternalStore(
    subscribeSurveyState,
    getSurveyStateSnapshot,
    getSurveyStateServerSnapshot,
  );

  if (!code) return null;

  if (done) {
    return (
      <section aria-labelledby="survey-done-title">
        <div className={doneRowStyles}>
          <IconTile color="teal" variant="onTint">
            <CircleCheck {...iconProps} />
          </IconTile>
          <div className="flex-1">
            <p
              id="survey-done-title"
              className="text-base font-semibold text-muted"
            >
              이미 조사에 응답하셨습니다
            </p>
            <p className="text-xs text-subtle">참여해 주셔서 감사합니다</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <OptionRow
        icon={<MessageSquareHeart {...iconProps} />}
        color="rose"
        title="교육 만족도 조사"
        subtitle="여섯 문항 · 1분이면 끝납니다"
        onClick={() => router.push("/survey")}
      />
    </section>
  );
}
