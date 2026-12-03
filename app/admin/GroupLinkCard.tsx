"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Copy, Check, Maximize2, X } from "lucide-react";
import { buildGroupLink, normalizeGroupCode } from "@/lib/services/groupCodeService";
import { Button } from "@/components/shared/Button";
import { Card } from "@/components/shared/Card";
import { issueGroupCode } from "@/lib/utils/groupCode";

export interface GroupLinkCardProps {
  code: string;
  /** 만족도 조사를 함께 받는 회차인지 — 링크에 `&s=1`이 붙는다. */
  survey?: boolean;
  /**
   * 지정 출제 문제 수. 0이면 지정 출제가 없는 회차다.
   *
   * 문제 목록 자체는 **링크에 싣지 않는다.** 주소에 담으면 교육생이 주소창에서
   * 바꿀 수 있고, 수십 개 번호를 QR에 실으면 코드 밀도가 나빠져 교육장 뒷줄에서
   * 스캔이 안 된다. 기기는 `/api/session`에 물어서 받아 간다.
   */
  pickCount?: number;
}

/**
 * 교육생 배포용 링크·QR 생성 카드.
 * 교육장에서 이 QR을 띄우면, 스캔해 들어온 응답만 해당 회차로 집계된다.
 */
export function GroupLinkCard({
  code,
  survey = false,
  pickCount = 0,
}: GroupLinkCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // SSR에서는 빈 문자열, 클라이언트에서만 실제 origin을 읽는다(하이드레이션 안전).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const normalized = normalizeGroupCode(code);
  const link =
    normalized && origin
      ? buildGroupLink(origin, normalized, { survey })
      : "";

  // 링크가 바뀔 때마다 QR을 다시 그린다(캔버스 렌더 — 외부 요청 없음).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !link) return;
    let cancelled = false;
    void (async () => {
      const QRCode = (await import("qrcode")).default;
      if (cancelled) return;
      await QRCode.toCanvas(canvas, link, { width: 200, margin: 1 });
    })();
    return () => {
      cancelled = true;
    };
  }, [link]);

  async function handleCopy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 클립보드 차단 환경 — 링크는 화면에 그대로 떠 있으므로 수동 복사 가능
    }
  }

  if (!normalized) {
    return (
      <Card>
        <p className="text-sm text-muted">
          교육반 생성하면 교육생 배포용 링크와 QR이 여기에 표시됩니다.
          <br />
          <span className="text-xs text-subtle">
            교육반 코드 형식: <code>MMDD-랜덤6자</code> (예: {issueGroupCode().slice(0, 4)}-7k2m9p)
          </span>
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-3">
      <h2 className="text-sm font-semibold text-foreground">
        교육생 배포용 링크 · QR
      </h2>

      <div className="flex justify-center rounded-xl bg-surface py-2">
        <button
          type="button"
          onClick={() => setZoomed(true)}
          disabled={!link}
          aria-label={`${normalized} 회차 참여 QR 크게 보기`}
          className="block cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <canvas
            ref={canvasRef}
            aria-label={`${normalized} 회차 참여 QR`}
            className="block"
          />
        </button>
      </div>
      {/* 아이콘을 QR 위에 겹치면 모듈을 가려 스캔을 방해하므로 아래 문구에 둔다. */}
      <p className="-mt-1 flex items-center justify-center gap-1 text-xs text-subtle">
        <Maximize2 size={12} strokeWidth={2} aria-hidden="true" />
        QR을 누르면 전체 화면으로 크게 띄웁니다
      </p>

      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-alt px-3 py-2 text-xs text-foreground-soft">
          {link}
        </code>
        <Button variant="secondary" size="sm" onClick={handleCopy}>
          {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
          {copied ? "복사됨" : "복사"}
        </Button>
      </div>

      <p className="text-xs text-subtle leading-relaxed">
        이 링크로 들어온 기기의 응답만 <b>{normalized}</b> 회차로 집계됩니다.
        회차 표시는 당일 자정에 자동 해제됩니다.
        {survey && " 교육생 홈 화면에 만족도 조사 버튼이 함께 뜹니다."}
        {pickCount > 0 &&
          ` 홈 맨 위에 지정 문제 ${pickCount}문제 카드가 뜹니다.`}
      </p>

      {zoomed && link && (
        <QrFullscreen
          link={link}
          code={normalized}
          onClose={() => setZoomed(false)}
        />
      )}
    </Card>
  );
}

/**
 * 교육장 스크린에 띄우는 전체 화면 QR.
 *
 * 뒷줄에서도 스캔되도록 화면 짧은 변에 맞춰 최대한 크게 보여준다. 작은 캔버스를
 * CSS로 늘리면 흐려지므로 큰 해상도로 새로 그리고, 스캐너가 모듈 경계를 잘 잡도록
 * 바탕은 흰색·여백(quiet zone)은 넉넉히 둔다.
 */
function QrFullscreen({
  link,
  code,
  onClose,
}: {
  link: string;
  code: string;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    void (async () => {
      const QRCode = (await import("qrcode")).default;
      if (cancelled) return;
      await QRCode.toCanvas(canvas, link, { width: 1024, margin: 2 });
      // toCanvas가 style.width/height를 픽셀로 박아 넣으므로 CSS 크기로 되돌린다.
      canvas.style.width = "";
      canvas.style.height = "";
    })();
    return () => {
      cancelled = true;
    };
  }, [link]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${code} 회차 참여 QR 전체 화면`}
      className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center gap-4 bg-white p-4 animate-[fade-in_0.2s_ease-in]"
      onClick={onClose}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block aspect-square h-auto w-[min(92vw,calc(100dvh-8rem))]"
      />
      <p className="font-mono text-2xl font-semibold tracking-wide text-foreground">
        {code}
      </p>
      <p className="text-xs text-subtle">화면을 누르거나 ESC로 닫습니다</p>

      <button
        type="button"
        onClick={onClose}
        aria-label="전체 화면 닫기"
        className="absolute right-3 top-3 rounded-full bg-surface-alt p-2 text-foreground-soft transition-colors hover:bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <X size={20} strokeWidth={2} />
      </button>
    </div>
  );
}
