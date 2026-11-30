import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** 분류 색. UI_GUIDE "분류 색" 표 — 옅은 바탕(tile-<색>) + 진한 아이콘(tile-<색>-ink). */
export type TileColor =
  | "green"
  | "violet"
  | "indigo"
  | "rose"
  | "amber"
  | "blue"
  | "teal";

export interface IconTileProps {
  color: TileColor;
  /** sm: 36px(번호/작은 타일), md: 44px(기본) */
  size?: "sm" | "md";
  /**
   * tint(기본): 옅은 색 원 — 흰 카드·바탕 위.
   * onTint: 반투명 흰 원 — 같은 색으로 칠한 카드(MenuCard·행) 안.
   */
  variant?: "tint" | "onTint";
  className?: string;
  /** lucide 아이콘 또는 숫자 */
  children: ReactNode;
}

// 리터럴 매핑 — 동적 `bg-tile-${color}` 금지(Tailwind가 클래스를 못 찾는다).
const tintStyles: Record<TileColor, string> = {
  green: "bg-tile-green text-tile-green-ink",
  violet: "bg-tile-violet text-tile-violet-ink",
  indigo: "bg-tile-indigo text-tile-indigo-ink",
  rose: "bg-tile-rose text-tile-rose-ink",
  amber: "bg-tile-amber text-tile-amber-ink",
  blue: "bg-tile-blue text-tile-blue-ink",
  teal: "bg-tile-teal text-tile-teal-ink",
};

const inkStyles: Record<TileColor, string> = {
  green: "text-tile-green-ink",
  violet: "text-tile-violet-ink",
  indigo: "text-tile-indigo-ink",
  rose: "text-tile-rose-ink",
  amber: "text-tile-amber-ink",
  blue: "text-tile-blue-ink",
  teal: "text-tile-teal-ink",
};

const sizeStyles: Record<NonNullable<IconTileProps["size"]>, string> = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
};

/** 아이콘/숫자를 담는 둥근 원. 그라데이션 없이 옅은 색 면 + 진한 아이콘. */
export function IconTile({
  color,
  size = "md",
  variant = "tint",
  className,
  children,
}: IconTileProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        variant === "tint"
          ? tintStyles[color]
          : cn("bg-surface/70", inkStyles[color]),
        sizeStyles[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** 같은 색으로 칠한 카드·행 바탕. MenuCard/OptionRow/ExternalLinkRow/TopicRow 공용. */
export const tileSurfaceStyles: Record<TileColor, string> = {
  green: "bg-tile-green",
  violet: "bg-tile-violet",
  indigo: "bg-tile-indigo",
  rose: "bg-tile-rose",
  amber: "bg-tile-amber",
  blue: "bg-tile-blue",
  teal: "bg-tile-teal",
};

/** 칠한 카드 안 끝 아이콘(›, ↗) 색. */
export const tileInkStyles = inkStyles;
