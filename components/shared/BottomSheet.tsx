"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  /**
   * 내용이 스크롤을 직접 맡는 시트.
   *
   * 기본 시트는 내용 높이에 맞춰 자라고 넘치면 시트 전체가 스크롤된다. 짧은
   * 메뉴에는 그게 맞지만, 안에 긴 목록이 있는 시트(문제 고르기)는 목록이
   * 자기 스크롤을 또 가지면서 스크롤바가 두 개 생긴다 — 검색·필터가 위로
   * 밀려 올라가 목록을 훑는 동안 손이 닿지 않는다.
   *
   * 켜면 시트 높이를 고정하고 바깥 스크롤을 없앤다. 내용이 `flex-1 min-h-0`로
   * 스크롤 영역을 직접 정해야 한다.
   */
  fill?: boolean;
  children: ReactNode;
}

/**
 * 하단에서 올라오는 모달 시트. 백드롭 + 불투명 흰색 패널.
 * 데이터 접근 없음 — 열림 상태/내용은 사용하는 페이지가 넘긴다.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  fill = false,
  children,
}: BottomSheetProps) {
  // open인 동안만 ESC 리스너 등록, 언마운트/닫힘 시 cleanup.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 animate-[fade-in_0.3s_ease-in]"
      onClick={onClose}
    >
      {/*
        화면 높이를 넘지 않게 막고 내용만 안에서 스크롤한다. 막지 않으면 내용이
        긴 시트(문제 고르기 등)는 제목과 바깥 영역이 화면 밖으로 밀려나, 휴대폰에서
        닫을 방법이 없어진다. 닫기 버튼은 스크롤과 상관없이 항상 위에 보인다.
      */}
      <div
        className={cn(
          "flex w-full max-w-md flex-col rounded-t-3xl bg-surface pb-6 pt-3 animate-[slide-up_0.4s_ease-out]",
          // fill은 높이를 고정한다 — 필터로 목록이 줄어도 시트가 들썩이지 않는다.
          fill ? "h-[90dvh]" : "max-h-[90dvh]",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-border-strong" />
          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {title && (
                <h2 className="text-lg font-bold text-foreground">{title}</h2>
              )}
              {subtitle && (
                <p className="text-sm text-muted">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-mr-2 -mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-subtle transition-colors hover:bg-surface-alt hover:text-foreground-soft"
            >
              <X size={22} strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <div
          className={cn(
            "mt-4 min-h-0 px-4",
            fill
              ? "flex flex-1 flex-col"
              : "overflow-y-auto overscroll-contain",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
