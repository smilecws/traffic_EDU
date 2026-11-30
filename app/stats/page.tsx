"use client";

import { useMemo } from "react";
import { BarChart3, ChevronRight, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useStats } from "@/lib/hooks/useStats";
import { useQuestions } from "@/lib/hooks/useQuestions";
import { useQuestionHistory } from "@/lib/hooks/useQuestionHistory";
import { useWrongNotes } from "@/lib/hooks/useWrongNotes";
import { Button } from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Spinner } from "@/components/shared/Spinner";
import {
  buildCategoryStats,
  weakCategories,
  wrongCountsByCategory,
  type CategoryStat,
} from "@/lib/utils/categoryStats";
import { cn } from "@/lib/utils/cn";

/** 약한 분야로 몇 개까지 집어 줄지. 너무 많으면 "약점"이 아니게 된다. */
const WEAK_LIMIT = 3;

/**
 * 내 학습 통계 — 내가 무엇을 더 봐야 하는지 한 화면에서 답한다.
 *
 * 전체 사용자 집계는 /stats/global로 나눴다. 읽는 목적이 다르고, 한 화면에
 * 쌓으면 Top 50에 밀려 내 성적이 스크롤 아래로 묻힌다.
 */
export default function StatsPage() {
  const router = useRouter();
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: questions, isLoading: questionsLoading } = useQuestions();
  const { data: history, isLoading: historyLoading } = useQuestionHistory();
  const { data: notes } = useWrongNotes();

  const categoryStats = useMemo(
    () => buildCategoryStats(questions ?? [], history ?? {}),
    [questions, history],
  );
  const weak = useMemo(
    () => weakCategories(categoryStats).slice(0, WEAK_LIMIT),
    [categoryStats],
  );
  const wrongCounts = useMemo(
    () =>
      wrongCountsByCategory(
        questions ?? [],
        (notes ?? []).map((n) => n.questionId),
      ),
    [questions, notes],
  );

  const totalQuestions = categoryStats.reduce((sum, c) => sum + c.total, 0);
  const solvedCount = categoryStats.reduce((sum, c) => sum + c.solved, 0);

  /**
   * 요약과 분야별을 따로 기다린다.
   *
   * 누적 정답률은 localStorage만 있으면 바로 그릴 수 있는데, 분야별은 문제
   * 데이터(1.4MB)를 받아야 한다. 하나로 묶어 기다리면 이미 가진 숫자까지
   * 네트워크를 기다리며 스피너에 가려진다.
   */
  const categoriesLoading = questionsLoading || historyLoading;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 space-y-6">
      <PageHeader title="내 학습 통계" />

      {/*
        전체 사용자 집계로 넘어가는 입구.
        내 성적 위에 둔다 — 두 화면을 오가는 길을 스크롤 끝까지 내려가지 않아도
        보이게 하는 쪽이, 들어올 때마다 어디로 갈지 바로 고를 수 있다.
      */}
      <button
        type="button"
        onClick={() => router.push("/stats/global")}
        className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left shadow-sm transition-colors hover:bg-surface-alt"
      >
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tile-teal text-tile-teal-ink">
          <Users size={22} strokeWidth={1.5} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">
            전체 학습 통계
          </span>
          <span className="block text-xs text-subtle">
            모든 사용자가 많이 틀리는 문제 Top 50
          </span>
        </span>
        <ChevronRight
          size={18}
          strokeWidth={1.5}
          aria-hidden
          className="shrink-0 text-subtle"
        />
      </button>

      {statsLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Spinner label="학습 통계를 불러오는 중" />
        </Card>
      ) : (
        <PersonalSummary
          stats={stats}
          solvedCount={solvedCount}
          totalQuestions={totalQuestions}
          onStart={() => router.push("/quiz/play")}
        />
      )}

      {categoriesLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Spinner label="분야별 성적을 불러오는 중" />
        </Card>
      ) : (
        <>
          {weak.length > 0 && (
            <WeakCategories
              weak={weak}
              wrongCounts={wrongCounts}
              onReviewWrong={(category) =>
                router.push(
                  `/quiz/play?mode=wrong&category=${encodeURIComponent(category)}`,
                )
              }
              onPractice={(category) =>
                router.push(
                  `/quiz/play?mode=random&category=${encodeURIComponent(category)}`,
                )
              }
            />
          )}

          <CategoryTable stats={categoryStats} />
        </>
      )}

      {/* 개인 오답 — 오답노트(/notes)로 일원화. 새 화면을 만들지 않는다. */}
      <section className="space-y-3">
        <p className="text-sm text-muted leading-relaxed">
          내가 틀린 문제는 오답노트에서 확인하고 다시 복습할 수 있습니다.
        </p>
        <Button variant="secondary" onClick={() => router.push("/notes")}>
          오답노트에서 복습하기
          {notes && notes.length > 0 ? ` (${notes.length})` : ""}
        </Button>
      </section>
    </main>
  );
}

/** 누적 정답률 + 진도 요약. 빈 상태를 자체 처리한다. */
function PersonalSummary({
  stats,
  solvedCount,
  totalQuestions,
  onStart,
}: {
  stats: ReturnType<typeof useStats>["data"];
  solvedCount: number;
  totalQuestions: number;
  onStart: () => void;
}) {
  const totalAnswered = stats?.totalAnswered ?? 0;

  // 빈 상태 — 아직 푼 문제가 없음.
  if (!stats || totalAnswered === 0) {
    return (
      <Card className="space-y-4">
        <p className="text-sm text-muted leading-relaxed">
          아직 푼 문제가 없습니다. 첫 퀴즈를 풀면 누적 정답률과 분야별 성적이
          여기에 표시됩니다.
        </p>
        <div>
          <Button onClick={onStart}>퀴즈 시작</Button>
        </div>
      </Card>
    );
  }

  const accuracy = Math.round((stats.totalCorrect / totalAnswered) * 100);

  return (
    <Card className="space-y-4">
      <div className="flex items-end justify-between">
        <span className="text-sm text-muted">누적 정답률</span>
        <span className="tabular-nums font-mono text-4xl font-bold text-success-ink">
          {accuracy}%
        </span>
      </div>
      <ProgressBar value={accuracy} max={100} />
      <p className="text-xs text-subtle tabular-nums">
        총 {totalAnswered}문제 중 {stats.totalCorrect}문제 정답 · 세션{" "}
        {stats.totalSessions}회
      </p>

      {/* 진도는 문제 데이터가 와야 분모를 안다 — 오기 전엔 줄 자체를 내지 않는다. */}
      {totalQuestions > 0 && (
        <div className="space-y-1.5 border-t border-border pt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">진도</span>
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {solvedCount}/{totalQuestions}문제
            </span>
          </div>
          <ProgressBar value={solvedCount} max={totalQuestions} />
        </div>
      )}
    </Card>
  );
}

/**
 * 약한 분야 — 정답률 낮은 순 상위 몇 개.
 *
 * 시도가 적은 분야는 weakCategories가 이미 걸러 준다. 1~2번 풀어 틀린 분야를
 * "약점 0%"로 올리면 매번 같은 분야만 집어 주게 된다.
 */
function WeakCategories({
  weak,
  wrongCounts,
  onReviewWrong,
  onPractice,
}: {
  weak: CategoryStat[];
  /** 분야 → 오답노트에 남은 문항 수. 없는 분야는 복습 버튼을 띄우지 않는다. */
  wrongCounts: Map<string, number>;
  onReviewWrong: (category: string) => void;
  onPractice: (category: string) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <BarChart3 size={18} strokeWidth={1.5} className="text-danger" />
        <h2 className="text-base font-semibold text-foreground">약한 분야</h2>
      </div>
      <Card className="space-y-3 p-3">
        {weak.map((stat) => (
          <div key={stat.category} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-sm text-foreground">
                {stat.label}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-danger-ink">
                {Math.round((stat.accuracy ?? 0) * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ProgressBar
                value={(stat.accuracy ?? 0) * 100}
                max={100}
                className="flex-1"
              />
              <span className="shrink-0 text-xs text-subtle tabular-nums">
                {stat.correct}/{stat.attempts}
              </span>
            </div>
            {/*
              두 버튼은 하는 일이 다르다 — 섞으면 "다시 풀기"를 눌렀는데 틀린
              문제가 한 개도 안 나오는 일이 생긴다(랜덤 출제는 안 푼 문제를
              먼저 고르므로 이미 푼 오답은 구조적으로 빠진다).
              · 복습: 이 분야에서 틀린 그 문제들
              · 더 풀기: 이 분야의 새 문제
            */}
            <div className="space-y-2">
              {(wrongCounts.get(stat.category) ?? 0) > 0 && (
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => onReviewWrong(stat.category)}
                >
                  틀린 문제 {wrongCounts.get(stat.category)}개 다시 풀기
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => onPractice(stat.category)}
              >
                {stat.label} 더 풀기
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}

/**
 * 분야별 성적 표 — 13분야 전부.
 *
 * 아직 안 푼 분야도 빼지 않는다. 비어 있는 줄이 "여기는 손도 안 댔다"는
 * 정보이고, 그게 다음에 무엇을 풀지 고르는 데 쓰인다.
 */
function CategoryTable({ stats }: { stats: CategoryStat[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">분야별 성적</h2>
      <Card className="p-2">
        <ul className="divide-y divide-border">
          {stats.map((stat) => {
            const percent =
              stat.accuracy === null ? null : Math.round(stat.accuracy * 100);
            return (
              <li
                key={stat.category}
                className="flex items-center gap-3 px-2 py-2.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">
                    {stat.label}
                  </span>
                  <span className="block text-xs text-subtle tabular-nums">
                    {stat.solved}/{stat.total}문제 풀이
                    {stat.attempts > stat.solved
                      ? ` · 시도 ${stat.attempts}회`
                      : ""}
                  </span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums",
                    percent === null
                      ? "text-subtle"
                      : percent >= 80
                        ? "text-success-ink"
                        : percent >= 60
                          ? "text-warning-ink"
                          : "text-danger-ink",
                  )}
                >
                  {percent === null ? "—" : `${percent}%`}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="text-xs text-subtle leading-relaxed">
        정답률은 시도 기준입니다 — 같은 문제를 다시 풀면 그 결과까지 반영됩니다.
        한 분야를 3번 이상 풀면 &lsquo;약한 분야&rsquo;에 올라옵니다.
      </p>
    </section>
  );
}
