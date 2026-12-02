"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/** 이만큼 넘게 끌면 "드래그"로 보고, 놓을 때 칩 클릭을 막는다(px). */
const DRAG_THRESHOLD = 5;

/**
 * 가로로 넘치는 칩 줄 — 손가락·마우스 어느 쪽으로도 밀 수 있게 한다.
 *
 * `overflow-x-auto`만 두고 스크롤바를 숨기면 터치에서는 밀리지만, PC에서는
 * 휠이 세로로만 돌고 끌기도 안 돼서 **뒤쪽 칩에 닿을 방법이 없다**. 그래서
 * - 세로 휠을 가로 스크롤로 바꾸고,
 * - 마우스로 끌어서 밀 수 있게 하고(끈 뒤 놓을 때 칩이 눌리지 않게),
 * - 넘친 쪽에만 좌우 화살표와 페이드를 띄워 "더 있다"는 걸 보여 준다.
 */
export function ChipScroller({
  children,
  className,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  /** 스크롤 영역 이름(예: "주제 필터") */
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(
    null,
  );
  const suppressClick = useRef(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    // 구형 브라우저·테스트 환경(jsdom)에는 없을 수 있다 — 없으면 스크롤 때만 갱신.
    const ro =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    ro?.observe(el);

    // React의 onWheel은 passive라 preventDefault가 먹지 않는다 — 직접 단다.
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // 이미 가로 휠
      const max = el.scrollWidth - el.clientWidth;
      const next = Math.min(max, Math.max(0, el.scrollLeft + e.deltaY));
      if (next === el.scrollLeft) return; // 끝이면 페이지 세로 스크롤에 양보
      e.preventDefault();
      el.scrollLeft = next;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro?.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [update]);

  const scrollByPage = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: "smooth" });
  };

  return (
    <div className={cn("relative", className)}>
      <div
        ref={ref}
        role="group"
        aria-label={ariaLabel}
        onScroll={update}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          drag.current = {
            x: e.clientX,
            left: ref.current?.scrollLeft ?? 0,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = ref.current;
          if (!d || !el) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
          if (!d.moved) {
            d.moved = true;
            el.setPointerCapture(e.pointerId);
          }
          el.scrollLeft = d.left - dx;
        }}
        onPointerUp={() => {
          suppressClick.current = drag.current?.moved ?? false;
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        className="-mx-1 flex select-none gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      {canLeft && (
        <EdgeButton side="left" onClick={() => scrollByPage(-1)} />
      )}
      {canRight && (
        <EdgeButton side="right" onClick={() => scrollByPage(1)} />
      )}
    </div>
  );
}

function EdgeButton({
  side,
  onClick,
}: {
  side: "left" | "right";
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-y-0 flex items-center pb-1",
        side === "left"
          ? "-left-1 bg-gradient-to-r from-surface via-surface/90 to-transparent pr-4"
          : "-right-1 bg-gradient-to-l from-surface via-surface/90 to-transparent pl-4",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClick}
        className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-sm transition-colors hover:bg-surface-alt"
      >
        <Icon size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}
