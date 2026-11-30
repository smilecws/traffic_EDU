import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  IconTile,
  tileInkStyles,
  tileSurfaceStyles,
  type TileColor,
} from "./IconTile";

export interface TopicRowProps {
  /** 1-based. "01" 형태로 zero-pad 표시 */
  index: number;
  color: TileColor;
  title: string;
  /** 미지정이면 정적 */
  onClick?: () => void;
}

const rowStyles = "flex w-full items-center gap-3 rounded-2xl p-4 text-left";

/** 분류 색으로 칠한 행 — 번호 원 + 제목 + 원 안 화살표(›). 학습하기 주제 리스트 행. */
export function TopicRow({ index, color, title, onClick }: TopicRowProps) {
  const label = String(index).padStart(2, "0");
  const content = (
    <>
      <IconTile color={color} size="sm" variant="onTint">
        <span className="text-sm font-semibold tabular-nums">{label}</span>
      </IconTile>
      <span className="flex-1 text-base font-semibold text-foreground">
        {title}
      </span>
      <span
        className={cn(
          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface/70",
          tileInkStyles[color],
        )}
      >
        <ChevronRight size={18} strokeWidth={1.5} />
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          rowStyles,
          tileSurfaceStyles[color],
          "transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        )}
      >
        {content}
      </button>
    );
  }

  return <div className={cn(rowStyles, tileSurfaceStyles[color])}>{content}</div>;
}
