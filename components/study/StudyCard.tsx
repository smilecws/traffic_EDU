import { Check } from "lucide-react";
import type { StudyCard } from "@/lib/types/study";
import { IconTile } from "@/components/shared/IconTile";
import { cn } from "@/lib/utils/cn";
import { ComparisonTable } from "./ComparisonTable";

interface StudyCardProps {
  card: StudyCard;
}

// badge.code 자유 태그 → pill 색 매핑. 매핑에 없으면 기본 slate.
const codeStyles: Record<string, string> = {
  법: "bg-tile-blue text-tile-blue-ink",
  법규: "bg-tile-blue text-tile-blue-ink",
  규칙: "bg-tile-blue text-tile-blue-ink",
  RULE: "bg-tile-blue text-tile-blue-ink",
  처벌: "bg-tile-rose text-tile-rose-ink",
  PENALTY: "bg-tile-rose text-tile-rose-ink",
  범칙금: "bg-tile-rose text-tile-rose-ink",
  안전: "bg-tile-green text-tile-green-ink",
  안전운전: "bg-tile-green text-tile-green-ink",
  사고예방: "bg-tile-green text-tile-green-ink",
  개념: "bg-tile-violet text-tile-violet-ink",
  정의: "bg-tile-violet text-tile-violet-ink",
  범위: "bg-tile-violet text-tile-violet-ink",
  SCOPE: "bg-tile-violet text-tile-violet-ink",
};

const DEFAULT_CODE_STYLE = "bg-surface-alt text-muted";

export function StudyCard({ card }: StudyCardProps) {
  const code = card.badge?.code;
  const keyPoints = card.key_points ?? [];
  const tables = card.comparison_tables ?? [];

  return (
    <article className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-3">
      {/* 헤더: 번호 뱃지 + 제목/라벨/코드 태그 */}
      <div className="flex gap-3">
        <IconTile color="violet" size="sm" className="text-sm font-semibold tabular-nums">
          {card.number}
        </IconTile>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            {card.label && (
              <p className="text-xs text-subtle">{card.label}</p>
            )}
            {code && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                  codeStyles[code] ?? DEFAULT_CODE_STYLE,
                )}
              >
                {code}
              </span>
            )}
          </div>
          <h3 className="text-base font-semibold text-foreground">
            {card.title}
          </h3>
          {card.subtitle && (
            <p className="text-sm text-muted">{card.subtitle}</p>
          )}
        </div>
      </div>

      {/* 본문 */}
      {card.body && (
        <p className="text-sm text-muted leading-relaxed">{card.body}</p>
      )}

      {/* 핵심 포인트 */}
      {keyPoints.length > 0 && (
        <div className="rounded-lg bg-surface-alt border border-border p-3">
          <ul className="space-y-1.5">
            {keyPoints.map((point, i) => (
              <li key={i} className="flex gap-2 text-sm text-foreground-soft">
                <Check
                  size={16}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-brand"
                />
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 비교표 */}
      {tables.length > 0 && (
        <div className="space-y-3">
          {tables.map((table, i) => (
            <ComparisonTable
              key={i}
              headers={table.headers}
              rows={table.rows}
            />
          ))}
        </div>
      )}
    </article>
  );
}
