import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import QueryProvider from "@/components/QueryProvider";
import GroupCodeCapture from "@/components/GroupCodeCapture";
import { BottomNav } from "@/components/layout/BottomNav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Geist에는 한글이 없다. 한글은 Noto Sans KR로 고정해 기기마다 글꼴이 달라지지 않게 한다.
// 한글 글꼴은 글자 범위별로 잘게 나뉘어 있어 미리 받지 않고(preload: false)
// 화면에 쓰인 글자 범위만 받는다.
const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  weight: ["400", "500", "600", "700"],
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "초심찾기 도로교통법",
  description:
    "데이터 기반 도로교통법 학습 플랫폼 — 약점 영역을 분석하고 학습 효율을 높입니다. 로그인 없이 바로 시작하세요.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSansKr.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* 진입 URL의 ?g=(교육 회차 코드) 캡처 — 화면 없음 */}
        <GroupCodeCapture />
        <QueryProvider>{children}</QueryProvider>
        <BottomNav />
      </body>
    </html>
  );
}
