import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type CardProps = HTMLAttributes<HTMLDivElement>;

/**
 * 카드 컨테이너. UI_GUIDE 라이트 카드 스타일(rounded-3xl + 미색 카드 + 옅은 테두리 + 아주 옅은 그림자).
 */
export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-border bg-surface p-5 shadow-sm shadow-foreground/5",
        className,
      )}
      {...props}
    />
  );
}
