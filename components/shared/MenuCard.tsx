import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { IconTile, tileSurfaceStyles, type TileColor } from "./IconTile";

export interface MenuCardProps {
  /** lucide 아이콘 */
  icon: ReactNode;
  color: TileColor;
  title: string;
  subtitle: string;
  /** 우상단 빨강 카운트 뱃지(예: 오답 78). undefined면 미표시 */
  badge?: number;
  /** 미지정이면 비활성(정적) — 클릭 불가 */
  onClick?: () => void;
}

const cardStyles =
  "relative flex flex-col gap-3 rounded-3xl p-5 text-left";

/** 분류 색으로 칠한 카드 — 원 아이콘 + 제목 + 부제(+선택적 카운트 뱃지). 홈 / 문제 허브 메뉴 공용. */
export function MenuCard({
  icon,
  color,
  title,
  subtitle,
  badge,
  onClick,
}: MenuCardProps) {
  const content = (
    <>
      {badge !== undefined && (
        <span className="absolute right-3 top-3 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
          {badge}
        </span>
      )}
      <IconTile color={color} variant="onTint">
        {icon}
      </IconTile>
      <div>
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          cardStyles,
          tileSurfaceStyles[color],
          "transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        )}
      >
        {content}
      </button>
    );
  }

  return <div className={cn(cardStyles, tileSurfaceStyles[color])}>{content}</div>;
}
