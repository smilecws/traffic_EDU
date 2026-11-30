import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  IconTile,
  tileInkStyles,
  tileSurfaceStyles,
  type TileColor,
} from "./IconTile";

export interface ExternalLinkRowProps {
  /** lucide 아이콘 */
  icon: ReactNode;
  color: TileColor;
  title: string;
  subtitle: string;
  /** 있으면 <a target="_blank">, 없으면 정적 */
  href?: string;
}

const rowStyles = "flex w-full items-center gap-3 rounded-2xl p-4 text-left";

/** 분류 색으로 칠한 행 — 원 아이콘 + 제목/부제 + 원 안 외부 링크 화살표(↗). 홈 하단 "외부 페이지" 행. */
export function ExternalLinkRow({
  icon,
  color,
  title,
  subtitle,
  href,
}: ExternalLinkRowProps) {
  const content = (
    <>
      <IconTile color={color} variant="onTint">
        {icon}
      </IconTile>
      <div className="flex-1">
        <p className="text-base font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>
      <span
        className={cn(
          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface/70",
          tileInkStyles[color],
        )}
      >
        <ArrowUpRight size={18} strokeWidth={1.5} />
      </span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          rowStyles,
          tileSurfaceStyles[color],
          "transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        )}
      >
        {content}
      </a>
    );
  }

  return <div className={cn(rowStyles, tileSurfaceStyles[color])}>{content}</div>;
}
