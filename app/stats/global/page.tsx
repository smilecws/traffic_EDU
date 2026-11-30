"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Star } from "lucide-react";
import { useGlobalStats } from "@/lib/hooks/useGlobalStats";
import { useQuestions } from "@/lib/hooks/useQuestions";
import { useFavorites } from "@/lib/hooks/useFavorites";
import { QuizCard } from "@/components/quiz/QuizCard";
import { Button } from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import { PageHeader } from "@/components/shared/PageHeader";
import { Spinner } from "@/components/shared/Spinner";
import { CategoryWrongRateChart } from "@/components/stats/CategoryWrongRateChart";
import type { Question } from "@/lib/types";
import { cn } from "@/lib/utils/cn";

/**
 * 전체 학습 통계 — 모든 사용자의 오답을 모아 많이 틀리는 문제를 보여 준다.
 *
 * 내 통계(/stats)와 화면을 나눈 이유는 읽는 목적이 다르기 때문이다. 내 통계는
 * "내가 무엇을 더 봐야 하는가"를, 이 화면은 "사람들이 무엇을 틀리는가"를 본다.
 * 한 화면에 쌓으면 뒤쪽이 스크롤에 묻힌다.
 */
export default function GlobalStatsPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 space-y-6">
      {/* 바로 들어왔을 때 ←가 내 통계로 가도록 상위 경로를 지정한다. */}
      <PageHeader title="전체 학습 통계" parentHref="/stats" />

      <p className="text-sm text-slate-600 leading-relaxed">
        전체 사용자의 응답을 모아 집계한 결과입니다. 많이 틀리는 문제부터
        확인해 보세요.
      </p>

      <CategoryWrongRates />

      <GlobalTop50 />
    </main>
  );
}

/**
 * 분야별 오답률 섹션.
 *
 * Top 50보다 **위에** 둔다. "어느 분야가 약한가"가 먼저 읽히고, 그다음에
 * "구체적으로 어떤 문제인가"로 내려가는 순서가 자연스럽다.
 */
function CategoryWrongRates() {
  const { data: aggregate, isLoading } = useGlobalStats();

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-900">
        분야별 오답률
      </h2>

      {isLoading ? (
        <Card className="flex items-center justify-center py-12">
          <Spinner label="분야별 오답률을 불러오는 중" />
        </Card>
      ) : (
        <CategoryWrongRateChart
          categories={aggregate?.categories ?? []}
          minAttempts={aggregate?.categoryMinAttempts}
        />
      )}
    </section>
  );
}

/**
 * 오답률 높은 문제 Top 50 섹션.
 * useGlobalStats(정적 JSON)로 집계를 가져와 useQuestions로 문제 텍스트를 조인한다.
 * 집계가 이미 오답률순으로 제공하므로 그대로 렌더한다.
 * 집계 미구성/집계 전(null·빈 배열)은 에러가 아니라 안내로 처리한다.
 */
function GlobalTop50() {
  const { data: aggregate, isLoading: aggregateLoading } = useGlobalStats();
  const { data: questions, isLoading: questionsLoading } = useQuestions();

  // questionId → Question 조인 맵.
  const questionById = useMemo(() => {
    const map = new Map<string, Question>();
    for (const q of questions ?? []) map.set(q.id, q);
    return map;
  }, [questions]);

  const loading = aggregateLoading || questionsLoading;

  // 즐겨찾기 — 목록의 ⭐와 펼친 문제 카드의 ⭐가 같은 상태를 공유한다.
  const { data: favorites, toggleFavorite } = useFavorites();
  const favoriteIds = useMemo(
    () => new Set((favorites ?? []).map((f) => f.questionId)),
    [favorites],
  );

  /** 펼쳐 둔 문제 — 한 번에 하나만 펼쳐 목록이 지나치게 길어지지 않게 한다. */
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-900">
        오답률 높은 문제 Top 50
      </h2>

      {loading ? (
        <Card className="flex items-center justify-center py-12">
          <Spinner label="전체 통계를 불러오는 중" />
        </Card>
      ) : !aggregate || aggregate.top.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600 leading-relaxed">
            아직 집계된 데이터가 없습니다. 잠시 후 다시 확인해 주세요.
          </p>
        </Card>
      ) : (
        <Card className="space-y-1 p-2">
          <ol className="divide-y divide-[#ebe9f5]">
            {aggregate.top.map((entry, index) => {
              const question = questionById.get(entry.questionId);
              // 데이터 불일치(집계에만 있는 questionId) — 안전하게 건너뜀.
              if (!question) return null;
              return (
                <TopQuestionItem
                  key={entry.questionId}
                  rank={index + 1}
                  question={question}
                  wrong={entry.wrong}
                  attempts={entry.attempts}
                  wrongRate={entry.wrongRate}
                  open={openId === entry.questionId}
                  onToggleOpen={() =>
                    setOpenId((prev) =>
                      prev === entry.questionId ? null : entry.questionId,
                    )
                  }
                  isFavorite={favoriteIds.has(entry.questionId)}
                  onToggleFavorite={() => toggleFavorite(entry.questionId)}
                />
              );
            })}
          </ol>
          <p className="px-3 pt-1 text-xs text-slate-400">
            업데이트: {formatUpdatedAt(aggregate.updatedAt)}
          </p>
        </Card>
      )}
    </section>
  );
}

/**
 * Top 50의 한 줄. 줄을 누르면 그 자리에서 문제와 보기가 펼쳐진다.
 *
 * 펼쳐도 정답·해설은 바로 보여 주지 않는다. 많이 틀리는 문제일수록 직접 골라
 * 보고 확인하는 편이 복습이 되기 때문이다. "정답 확인"을 누르면 채점 화면과
 * 같은 방식으로 정답과 해설이 나온다. 고르지 않고 눌러도 정답은 볼 수 있다.
 */
function TopQuestionItem({
  rank,
  question,
  wrong,
  attempts,
  wrongRate,
  open,
  onToggleOpen,
  isFavorite,
  onToggleFavorite,
}: {
  rank: number;
  question: Question;
  wrong: number;
  attempts: number;
  wrongRate: number;
  open: boolean;
  onToggleOpen: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const panelId = `top-question-${question.id}`;

  function handleToggleOpen() {
    // 접었다 다시 펼치면 새로 풀 수 있게 처음 상태로 되돌린다.
    if (open) {
      setSelectedIds([]);
      setSubmitted(false);
    }
    onToggleOpen();
  }

  function handleChoice(id: number) {
    if (submitted) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <li>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={handleToggleOpen}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[#f5f4fb]"
        >
          <span className="w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-400">
            {rank}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block text-sm text-slate-900",
                !open && "line-clamp-2",
              )}
            >
              {question.question}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              {question.number}번 · 오답 {wrong}/{attempts}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-red-500">
            {Math.round(wrongRate * 100)}%
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className={cn(
              "shrink-0 text-slate-400 transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `${question.number}번 즐겨찾기 해제`
              : `${question.number}번 즐겨찾기 추가`
          }
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <Star
            strokeWidth={1.5}
            className={cn(
              "h-5 w-5",
              isFavorite && "fill-amber-500 text-amber-500",
            )}
          />
        </button>
      </div>

      {open && (
        <div id={panelId} className="space-y-3 px-1 pb-3 pt-1">
          <QuizCard
            question={question}
            selectedIds={selectedIds}
            submitted={submitted}
            onToggle={handleChoice}
            isFavorite={isFavorite}
            onToggleFavorite={onToggleFavorite}
          />
          {submitted ? (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setSelectedIds([]);
                setSubmitted(false);
              }}
            >
              다시 풀기
            </Button>
          ) : (
            <Button className="w-full" onClick={() => setSubmitted(true)}>
              정답 확인
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** 집계 시각(ISO8601)을 사람이 읽기 좋은 형태로. 파싱 실패 시 원문 표시. */
function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ko-KR");
}
