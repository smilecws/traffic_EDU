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
  onClick: () => void;
}

/** 분류 색으로 칠한 행 — 원 아이콘 + 제목/부제 + 원 안 화살표(›). 바텀시트/리스트의 선택 행. */
export function OptionRow({
  icon,
  color,
  title,
  subtitle,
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
