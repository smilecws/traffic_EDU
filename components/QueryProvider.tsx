"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { resetStaleQuestionData } from "@/lib/services/dataVersionService";

// 문제 세트 교체로 의미를 잃은 개인 기록을 비운다.
//
// 모듈 로드 시점에 호출하는 이유는 **순서** 때문이다. 이 provider는 루트
// 레이아웃에서 모든 화면을 감싸므로, 모듈 평가는 어떤 화면이 통계·오답노트를
// 읽기 전에 끝난다. 이펙트로 미루면 이미 읽어 캐시된 값이 화면에 한 번 스친다.
// SSR에서는 함수 안의 window 가드가 받아낸다.
resetStaleQuestionData();

export default function QueryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
