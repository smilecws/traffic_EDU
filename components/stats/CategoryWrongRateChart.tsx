import type { GlobalCategoryEntry } from "@/lib/types";
import { QUESTION_CATEGORIES } from "@/lib/data/questionCategories";
import { Card } from "@/components/shared/Card";

/**
 * 분야별 오답률 — 전체 사용자 집계.
 *
 * 형태: 오답률 높은 순 가로 막대. 13개 분야의 크기를 견주는 일이므로 막대가
 * 맞고, 분야 이름이 길어 세로 막대로는 라벨이 겹친다.
 *
 * 색: **모든 막대가 한 색**이다. 분야에는 자연스러운 순서가 없어서, 값이 클수록
 * 진하게 칠하면 막대 길이를 색으로 한 번 더 인코딩하는 셈이 된다(정보는 늘지
 * 않고 색 채널만 소모된다). 계열이 하나뿐이라 범례도 두지 않는다 — 제목이 곧
 * 계열 이름이다.
 *
 * 축: 0~100% 고정. 최댓값에 맞춰 늘리면 20%짜리 막대가 꽉 찬 것처럼 보인다.
 *
 * 모든 수치를 글자로 함께 적는다. 막대 길이를 눈대중하거나 마우스를 올려야만
 * 값을 알 수 있게 두지 않는다(모바일에는 호버가 없다).
 */
export interface CategoryWrongRateChartProps {
  categories: GlobalCategoryEntry[];
  /** 분야를 올리는 데 쓴 최소 응답 수 — 안내 문구에 그대로 쓴다. */
  minAttempts?: number;
}

/** 분야 값 → 짧은 라벨. 목록에 없으면 원래 이름을 그대로 쓴다. */
function labelOf(category: string): string {
  return (
    QUESTION_CATEGORIES.find((c) => c.value === category)?.label ?? category
  );
}

export function CategoryWrongRateChart({
  categories,
  minAttempts,
}: CategoryWrongRateChartProps) {
  if (categories.length === 0) {
    return (
      <Card>
        <p className="text-sm text-slate-600 leading-relaxed">
          아직 분야별로 보여 줄 만큼 응답이 모이지 않았습니다.
          {minAttempts != null
            ? ` 한 분야에 ${minAttempts}회 이상 응답이 쌓이면 표시됩니다.`
            : ""}
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-4">
      <ul role="list" className="space-y-3.5">
        {categories.map((entry) => {
          const percent = Math.round(entry.wrongRate * 100);
          const label = labelOf(entry.category);
          return (
            <li
              key={entry.category}
              className="space-y-1.5"
              title={`${label} — 오답률 ${percent}% (응답 ${entry.attempts}회 중 ${entry.wrong}회 오답)`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-sm text-slate-900">
                  {label}
                </span>
                {/* 수치는 텍스트 색을 입는다 — 데이터 색은 막대만 쓴다. */}
                <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                  {percent}%
                </span>
              </div>

              {/*
                막대. 0~100% 트랙 위에 오답률만큼 채운다.
                끝만 4px 둥글고 기준선(왼쪽)은 각지게 둔다 — 어디서 시작하는지가
                길이를 읽는 기준이므로 흐리면 안 된다.
              */}
              <div
                className="h-2.5 overflow-hidden rounded-[4px] bg-[#f1eefc]"
                role="img"
                aria-label={`${label} 오답률 ${percent}퍼센트`}
              >
                <div
                  className="h-full rounded-r-[4px] bg-[#8b5cf6]"
                  style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
                />
              </div>

              <p className="text-xs text-slate-400 tabular-nums">
                응답 {entry.attempts}회 중 {entry.wrong}회 오답
              </p>
            </li>
          );
        })}
      </ul>

      {minAttempts != null && (
        <p className="border-t border-[#ebe9f5] pt-3 text-xs text-slate-400 leading-relaxed">
          응답 {minAttempts}회 이상인 분야만 표시합니다. 적은 응답으로 0%·100%가
          나오면 순위가 통째로 뒤집히기 때문입니다.
        </p>
      )}
    </Card>
  );
}
