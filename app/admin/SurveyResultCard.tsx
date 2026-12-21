"use client";

import { Download } from "lucide-react";
import {
  toSurveyCsv,
  type SurveyStats,
} from "@/lib/services/adminSurveyService";
import { Button } from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import { ProgressBar } from "@/components/shared/ProgressBar";

/** 척도 양끝 설명 — 설문 화면과 같은 문구. */
const SCALE_HINT = "1 전혀 그렇지 않다 ~ 5 매우 그렇다";

/**
 * 만족도 집계 카드 — 오답률 조회와 같은 조건(회차·기간)으로 함께 불러온다.
 *
 * 응답이 0건이어도 카드를 숨기지 않는다. "설문을 안 켠 회차"와 "조회가 아직
 * 안 된 상태"를 구분할 수 없으면, 강사는 응답이 사라진 줄 알고 다시 조회한다.
 */
export function SurveyResultCard({
  survey,
  today,
}: {
  survey: SurveyStats;
  /** CSV 파일명에 쓰는 오늘 날짜(`yyyy-MM-dd`) — 전체 기간 조회용. */
  today: string;
}) {
  function handleDownload() {
    const blob = new Blob([toSurveyCsv(survey)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      survey.scope === "all"
        ? survey.from
          ? `만족도_전체회차_${survey.from}_${survey.to}.csv`
          : `만족도_전체기간_${today}.csv`
        : `만족도_${survey.code}_${survey.from}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (survey.responses === 0) {
    return (
      <Card className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">만족도 조사</h2>
        <p className="text-sm leading-relaxed text-muted">
          이 조건에서는 만족도 응답이 없습니다.
        </p>
        <p className="text-xs leading-relaxed text-subtle">
          교육반 생성 때 &ldquo;만족도 조사 함께 받기&rdquo;를 체크한 QR로 들어온
          교육생만 응답할 수 있습니다.
        </p>
      </Card>
    );
  }

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">만족도 조사</h2>
        <Button variant="ghost" size="sm" onClick={handleDownload}>
          <Download size={16} strokeWidth={1.5} />
          CSV
        </Button>
      </div>

      {/* 요약 */}
      <Card className="space-y-3">
        <div className="flex items-end justify-between">
          <span className="text-sm text-muted">전체 평균</span>
          <span className="font-mono text-4xl font-bold tabular-nums text-brand-strong">
            {survey.overallAverage?.toFixed(2) ?? "–"}
            <span className="text-base font-medium text-subtle"> / 5</span>
          </span>
        </div>
        <p className="text-xs tabular-nums text-subtle">
          응답 {survey.responses}건 · {SCALE_HINT}
        </p>
      </Card>

      {/* 문항별 */}
      {survey.items.map((item) => (
        <Card key={item.id} className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm text-foreground-soft">
              {item.legacy && (
                <span className="mr-1 rounded bg-surface-alt px-1.5 py-0.5 text-[10px] text-subtle">
                  이전 문항
                </span>
              )}
              {item.label}
              <span className="ml-1 text-xs tabular-nums text-subtle">
                ({item.answered}명)
              </span>
            </p>
            <span className="shrink-0 font-mono text-lg font-semibold tabular-nums text-foreground">
              {item.average?.toFixed(2) ?? "–"}
            </span>
          </div>

          {/* 평균을 5점 만점 비율로 — 숫자만으로는 한눈에 안 들어온다. */}
          <ProgressBar value={item.average ?? 0} max={5} />

          <ul className="flex gap-1 text-center text-xs tabular-nums">
            {item.distribution.map((count, i) => (
              <li
                key={i}
                className="flex-1 rounded-lg bg-surface-alt py-1 text-muted"
              >
                <span className="block text-[10px] text-subtle">
                  {i + 1}점
                </span>
                {count}
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {/* 추가문항 — 척도가 아니라 보기별 응답 수로 본다. */}
      {survey.frequency.answered > 0 && (
        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm text-foreground-soft">
              {survey.frequency.question}
            </p>
            <span className="shrink-0 text-xs tabular-nums text-subtle">
              {survey.frequency.answered}명
            </span>
          </div>
          <ul className="space-y-1.5">
            {survey.frequency.options.map((opt) => (
              <li key={opt.label} className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-muted">{opt.label}</span>
                  <span className="text-foreground">{opt.count}</span>
                </div>
                <ProgressBar value={opt.count} max={survey.frequency.answered} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 주관식 */}
      <Card className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-foreground">주관식 의견</h3>
          <span className="text-xs tabular-nums text-subtle">
            {survey.comments.length}건
          </span>
        </div>

        {survey.comments.length === 0 ? (
          <p className="text-sm text-muted">적어 준 의견이 없습니다.</p>
        ) : (
          <ul className="space-y-2">
            {survey.comments.map((comment, i) => (
              <li
                key={i}
                className="rounded-xl bg-surface-alt px-3 py-2 text-sm leading-relaxed text-foreground-soft"
              >
                {comment}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
