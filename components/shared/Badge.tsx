import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type BadgeVariant = "neutral" | "success" | "danger" | "warning" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-surface-alt text-muted",
  success: "bg-success-tint text-success-ink",
  danger: "bg-danger-tint text-danger-ink",
  warning: "bg-warning-tint text-warning-ink",
  info: "bg-info-tint text-info-ink",
};

/** 상태/주제 라벨. UI_GUIDE 시맨틱 색상. */
export function Badge({
  variant = "neutral",
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
