"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Send, TriangleAlert } from "lucide-react";
import {
  COMMENT_MAX_LENGTH,
  FREQUENCY_OPTIONS,
  FREQUENCY_QUESTION,
  OPTIONAL_QUESTION_NOTE,
  RATING_SCALE,
  SURVEY_QUESTIONS,
  SurveySubmitError,
  getSurveyStateServerSnapshot,
  getSurveyStateSnapshot,
  normalizeComment,
  submitSurvey,
  subscribeSurveyState,
  type SurveyRatingId,
  type SurveyRatings,
} from "@/lib/services/surveyService";
import { Button } from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import { PageHeader } from "@/components/shared/PageHeader";
import { Spinner } from "@/components/shared/Spinner";
import { cn } from "@/lib/utils/cn";

/** 척도 보기 이름 — 지면 설문과 같은 다섯 단계. 인덱스 0이 1점이다. */
const SCALE_LABELS = [
  "전혀 그렇지 않다",
  "그렇지 않다",
  "보통이다",
  "그렇다",
  "매우 그렇다",
] as const;

/**
 * 교육 만족도 조사 화면.
 *
 * 설문이 켜진 회차 QR로 들어온 기기에서만 의미가 있다. 회차가 없거나 이미
 * 응답했으면 그 사실을 알려 주고 폼을 띄우지 않는다(주소를 직접 쳐서 들어온 경우).
 *
 * 응답은 익명이다 — 회차 코드·점수·주관식만 저장하고 식별자는 남기지 않는다.
 */
export default function SurveyPage() {
  const router = useRouter();

  const { code, done } = useSyncExternalStore(
    subscribeSurveyState,
    getSurveyStateSnapshot,
    getSurveyStateServerSnapshot,
  );

  /**
   * localStorage는 하이드레이션 후에야 읽힌다. 그 전에 "설문이 없습니다"를
   * 한 프레임 비추지 않도록, 하이드레이션 전까지는 로딩으로 둔다.
   * (effect + setState 대신 외부 저장소 구독 형태로 — 연쇄 렌더가 없다.)
   */
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const [ratings, setRatings] = useState<Partial<Record<SurveyRatingId, number>>>(
    {},
  );
  const [frequency, setFrequency] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 제출 성공 — `done`보다 우선해서 감사 화면을 보여 준다. */
  const [submitted, setSubmitted] = useState(false);

  // 선택 문항(재취득 예정자만)은 비워 둬도 제출할 수 있다.
  const allAnswered =
    SURVEY_QUESTIONS.every(({ id, optional }) => optional || ratings[id] != null) &&
    frequency !== null;

  async function handleSubmit() {
    if (!code || !allAnswered || frequency === null) return;
    setBusy(true);
    setError(null);
    try {
      await submitSurvey({
        code,
        ratings: ratings as SurveyRatings,
        frequency,
        comment,
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof SurveySubmitError
          ? err.message
          : "응답을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-5 px-4 py-6">
      <PageHeader title="교육 만족도 조사" />

      {!mounted && (
        <Card className="flex items-center justify-center py-12">
          <Spinner label="확인 중" />
        </Card>
      )}

      {mounted && submitted && (
        <Card className="space-y-3 text-center">
          <CircleCheck
            size={40}
            strokeWidth={1.5}
            className="mx-auto text-tile-teal-ink"
          />
          <p className="text-base font-semibold text-foreground">
            응답이 제출되었습니다
          </p>
          <p className="text-sm leading-relaxed text-muted">
            참여해 주셔서 감사합니다. 의견은 다음 교육을 준비하는 데 쓰입니다.
          </p>
          <Button size="lg" className="w-full" onClick={() => router.push("/")}>
            홈으로
          </Button>
        </Card>
      )}

      {mounted && !submitted && !code && (
        <Card className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            지금은 참여할 수 있는 만족도 조사가 없습니다.
          </p>
          <p className="text-xs leading-relaxed text-subtle">
            교육장에서 받은 QR이나 링크로 들어오면 조사가 열립니다. 조사는 교육
            당일에만 열려 있습니다.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => router.push("/")}
          >
            홈으로
          </Button>
        </Card>
      )}

      {mounted && !submitted && code && done && (
        <Card className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">
            이미 조사에 응답하셨습니다. 참여해 주셔서 감사합니다.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => router.push("/")}
          >
            홈으로
          </Button>
        </Card>
      )}

      {mounted && !submitted && code && !done && (
        <>
          <Card className="space-y-2">
            <p className="text-sm leading-relaxed text-foreground-soft">
              교통안전 모의학습 앱에 대한 교육생 여러분의 의견을 수렴하고, 보다
              편리하고 효과적인 학습서비스를 제공하기 위해 실시합니다.
            </p>
            <p className="text-xs leading-relaxed text-subtle">
              응답 내용은 교육서비스 개선을 위한 통계자료로만 활용되며, 개인을
              식별할 수 있는 정보는 수집하지 않습니다.
            </p>
          </Card>

          {SURVEY_QUESTIONS.map(({ id, label, optional }, index) => (
            <Card key={id} className="space-y-3">
              <fieldset>
                <legend className="text-sm font-medium leading-relaxed text-foreground">
                  {index + 1}. {label}
                  {optional && (
                    <span className="font-normal text-subtle"> (선택)</span>
                  )}
                </legend>
                {optional && (
                  <p className="mt-1 text-xs leading-relaxed text-subtle">
                    ※ {OPTIONAL_QUESTION_NOTE} 해당하지 않으면 비워 두세요.
                  </p>
                )}

                <div className="mt-3 flex gap-1.5">
                  {RATING_SCALE.map((n) => (
                    <label key={n} className="flex-1">
                      <input
                        type="radio"
                        name={id}
                        value={n}
                        checked={ratings[id] === n}
                        onChange={() => {
                          setRatings((prev) => ({ ...prev, [id]: n }));
                          setError(null);
                        }}
                        // 선택 문항은 같은 보기를 다시 누르면 비운다(잘못 눌렀을 때).
                        onClick={() => {
                          if (optional && ratings[id] === n) {
                            setRatings((prev) => {
                              const next = { ...prev };
                              delete next[id];
                              return next;
                            });
                          }
                        }}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          "flex h-full cursor-pointer flex-col items-center gap-1 rounded-xl border border-border px-0.5 py-2.5 text-center transition-colors",
                          "text-muted hover:bg-surface-alt",
                          "peer-checked:border-brand-strong peer-checked:bg-brand-tint peer-checked:text-brand-deep",
                          "peer-focus-visible:ring-2 peer-focus-visible:ring-brand",
                        )}
                      >
                        <span className="font-mono text-base font-semibold tabular-nums">
                          {n}
                        </span>
                        <span className="break-keep text-[11px] leading-tight">
                          {SCALE_LABELS[n - 1]}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </Card>
          ))}

          <Card className="space-y-3">
            <fieldset>
              <legend className="text-sm font-medium leading-relaxed text-foreground">
                추가문항. {FREQUENCY_QUESTION}
              </legend>
              <div className="mt-3 space-y-2">
                {FREQUENCY_OPTIONS.map(({ value, label }) => (
                  <label key={value} className="block">
                    <input
                      type="radio"
                      name="frequency"
                      value={value}
                      checked={frequency === value}
                      onChange={() => {
                        setFrequency(value);
                        setError(null);
                      }}
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm transition-colors",
                        "text-foreground hover:bg-surface-alt",
                        "peer-checked:border-brand-strong peer-checked:bg-brand-tint peer-checked:font-semibold peer-checked:text-brand-deep",
                        "peer-focus-visible:ring-2 peer-focus-visible:ring-brand",
                      )}
                    >
                      <span className="font-mono tabular-nums text-subtle">
                        {value}
                      </span>
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </Card>

          <Card className="space-y-2">
            <label className="block space-y-2">
              <span className="text-sm font-medium text-foreground">
                그 밖에 의견이 있다면 적어 주세요{" "}
                <span className="font-normal text-subtle">(선택)</span>
              </span>
              <textarea
                value={comment}
                maxLength={COMMENT_MAX_LENGTH}
                rows={4}
                onChange={(e) => setComment(e.target.value)}
                placeholder="예: 실습 시간이 조금 더 길면 좋겠습니다"
                className="w-full resize-none rounded-xl border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-brand-strong focus:ring-2 focus:ring-brand-tint"
              />
            </label>

            {/* 자유 서술로 개인정보가 들어오는 것을 막는 유일한 수단 — 항상 보인다. */}
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-warning-ink">
              <TriangleAlert
                size={14}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0"
              />
              <span>
                이름·연락처 등 개인정보는 적지 마세요. 적힌 내용은 그대로
                저장됩니다.
              </span>
            </p>

            <p className="text-right text-xs tabular-nums text-subtle">
              {normalizeComment(comment).length}/{COMMENT_MAX_LENGTH}
            </p>
          </Card>

          <Button
            size="lg"
            className="w-full"
            disabled={!allAnswered || busy}
            onClick={() => void handleSubmit()}
          >
            <Send size={18} strokeWidth={1.5} />
            {busy ? "제출 중…" : "제출하기"}
          </Button>

          {!allAnswered && (
            <p className="text-center text-xs text-subtle">
              4번(선택)을 뺀 모든 문항에 답하면 제출할 수 있습니다.
            </p>
          )}

          {error && <p className="text-sm text-danger-ink">{error}</p>}
        </>
      )}
    </main>
  );
}
