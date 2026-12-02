import type { StatsScope, TopicStat } from "@/lib/services/adminStatsService";
import { Card } from "@/components/shared/Card";
import { ProgressBar } from "@/components/shared/ProgressBar";

/**
 * 주제별 오답률 — 이 반(또는 전체)이 어느 주제에서 약한지 한눈에 본다.
 *
 * 예전 "유형별(3분류) 오답률"은 너무 거칠어서 뺐지만, 13개 주제로 나누면
 * "이륜차 주제를 한 번 더 짚자" 같은 판단에 쓸 수 있다. 문항 필터(최소 응답 수·
 * 표시 개수)와 무관하게 전체 응답으로 집계한다.
 *
 * 응답이 적은 주제는 오답률이 크게 튀므로, 응답 수를 함께 적어 가려 읽게 한다.
 */
export function TopicStatsCard({
  topics,
  scope = "group",
}: {
  topics: TopicStat[];
  scope?: StatsScope;
}) {
  if (topics.length === 0) return null;

  return (
    <section aria-labelledby="topic-stats-title" className="space-y-2">
      <h2
        id="topic-stats-title"
        className="text-base font-semibold text-foreground"
      >
        {scope === "all" ? "주제별 오답률" : "이 회차 주제별 오답률"}
      </h2>
      <Card>
        <ul className="space-y-3">
          {topics.map((t) => {
            const percent = Math.round(t.wrongRate * 100);
            return (
              <li key={t.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-medium text-foreground">
                    {t.label}
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-danger-ink">
                    {percent}%
                  </span>
                </div>
                <ProgressBar value={percent} max={100} />
                <p className="text-xs tabular-nums text-subtle">
                  {t.questionCount}문항 · 응답 {t.attempts}건 중 오답 {t.wrong}건
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}
