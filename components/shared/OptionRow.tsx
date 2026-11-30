import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  IconTile,
  tileInkStyles,
  tileSurfaceStyles,
  type TileColor,
} from "./IconTile";

export interface OptionRowProps {
  /** lucide 아이콘 */
  icon: ReactNode;
  color: TileColor;
  title: string;
  subtitle?: string;
  /** 화살표 앞 빨강 카운트 뱃지(예: 오답 78). undefined면 미표시 */
  badge?: number;
  onClick: () => void;
}

/** 분류 색으로 칠한 행 — 원 아이콘 + 제목/부제 (+카운트 뱃지) + 원 안 화살표(›). 문제 허브 메뉴, 바텀시트 선택 행. */
export function OptionRow({
  icon,
  color,
  title,
  subtitle,
  badge,
  onClick,
}: OptionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl p-4 text-left transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        tileSurfaceStyles[color],
      )}
    >
      <IconTile color={color} variant="onTint">
        {icon}
      </IconTile>
      <div className="flex-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {badge !== undefined && (
        <span className="inline-flex min-w-6 shrink-0 items-center justify-center rounded-full bg-danger px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
          {badge}
        </span>
      )}
      <span
        className={cn(
          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface/70",
          tileInkStyles[color],
        )}
      >
        <ChevronRight size={18} strokeWidth={1.5} />
      </span>
    </button>
  );
}
