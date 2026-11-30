"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  ExternalLink,
  FileText,
  GraduationCap,
  ListOrdered,
  MoreVertical,
  ShieldCheck,
} from "lucide-react";
import { MenuCard } from "@/components/shared/MenuCard";
import { ExternalLinkRow } from "@/components/shared/ExternalLinkRow";
import { BottomSheet } from "@/components/shared/BottomSheet";
import { OptionRow } from "@/components/shared/OptionRow";
import { SurveyEntry } from "@/components/survey/SurveyEntry";
import { AssignmentEntry } from "@/components/assignment/AssignmentEntry";
import { useStats } from "@/lib/hooks/useStats";
import { useSolved } from "@/lib/hooks/useSolved";

const iconProps = { size: 24, strokeWidth: 1.5 } as const;

export default function Home() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: stats } = useStats();
  const { data: solved } = useSolved();
  const solvedCount = solved?.size ?? 0;
  const totalAnswered = stats?.totalAnswered ?? 0;
  const accuracy =
    totalAnswered === 0
      ? null
      : Math.round(((stats?.totalCorrect ?? 0) / totalAnswered) * 100);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 space-y-6">
      {/* 헤더 블록 */}
      <header className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-brand-strong">초심찾기</p>
          <h1 className="text-2xl font-bold text-foreground">도로교통법</h1>
        </div>
        <button
          type="button"
          aria-label="더보기"
          onClick={() => setMenuOpen(true)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-subtle"
        >
          <MoreVertical size={20} strokeWidth={1.5} />
        </button>
      </header>

      {/*
        이번 교육 문제 — 교수자가 문제를 지정한 회차 QR로 들어온 기기에만
        나타난다. 홈 **맨 위**에 둔다: 교육장에서 교육생이 가장 먼저 눌러야
        하는 것이고, 기능 카드 아래로 내려가면 스크롤에 묻힌다.
      */}
      <AssignmentEntry />

      {/* 인사 카드 — 오늘의 진도. 기록이 없으면 시작 안내만 보인다. */}
      <section className="rounded-3xl bg-tile-blue px-5 py-6 text-center">
        <p className="text-lg font-semibold leading-snug text-foreground">
          오늘도 차분하게,
          <br />
          한 문제씩 풀어 볼까요?
        </p>
        <p className="mt-2 text-sm text-muted tabular-nums">
          {solvedCount === 0
            ? "아직 푼 문제가 없어요 · 문제 풀기로 시작해요"
            : accuracy === null
              ? `푼 문제 ${solvedCount}개`
              : `푼 문제 ${solvedCount}개 · 정답률 ${accuracy}%`}
        </p>
      </section>

      {/* 기능 카드 2×2 그리드 */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">공부하기</h2>
        <div className="grid grid-cols-2 gap-3">
        <MenuCard
          icon={<BookOpen {...iconProps} />}
          color="green"
          title="학습하기"
          subtitle="개념과 자료로 차분히"
          onClick={() => router.push("/study")}
        />
        <MenuCard
          icon={<FileText {...iconProps} />}
          color="violet"
          title="문제 풀기"
          subtitle="모의고사 · 연습 · 오답"
          onClick={() => router.push("/quiz")}
        />
        <MenuCard
          icon={<ListOrdered {...iconProps} />}
          color="indigo"
          title="면허시험 순서"
          subtitle="응시 절차를 한 번에 정리"
          onClick={() => router.push("/guide/exam-order")}
        />
        <MenuCard
          icon={<CheckSquare {...iconProps} />}
          color="teal"
          title="준비물 가이드"
          subtitle="시험 당일 챙길 준비물"
          onClick={() => router.push("/guide/prep")}
        />
        </div>
      </section>

      {/* 외부 페이지 섹션 */}
      <section className="space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-medium text-subtle">
          <ExternalLink size={14} strokeWidth={1.5} />
          <span>한국도로교통공단 · 외부 페이지</span>
        </div>
        <div className="space-y-2">
          <ExternalLinkRow
            icon={<GraduationCap {...iconProps} />}
            color="indigo"
            title="안전운전 통합민원"
            subtitle="특별교통안전교육·운전면허시험 일정 조회"
            href="https://www.safedriving.or.kr/main.do"
          />
        </div>
      </section>

      {/*
        만족도 조사 — 설문이 켜진 회차 QR로 들어온 기기에만 나타난다.
        외부 페이지 섹션 **밖**에 둔다. 내부 기능이므로 그 안에 넣으면
        공단 페이지로 가는 링크처럼 보인다.
      */}
      <SurveyEntry />

      {/* ⋮ 설정 메뉴 */}
      <BottomSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="설정"
      >
        <div className="space-y-2.5">
          <OptionRow
            icon={<ShieldCheck {...iconProps} />}
            color="indigo"
            title="개인정보처리방침"
            subtitle="개인정보를 수집하지 않습니다"
            onClick={() => router.push("/privacy")}
          />
        </div>
      </BottomSheet>
    </main>
  );
}
