import type { Metadata, Viewport } from "next";
import "./globals.css";

const title = "N빵 정산기 · 모임비 정산을 30초 만에";
const description =
  "누가 얼마를 냈는지만 입력하면 송금 횟수가 가장 적은 정산 방법을 알려드려요. 술 안 마신 친구 제외, 직접 금액 지정, 카톡 공유까지.";

export const metadata: Metadata = {
  title: {
    default: title,
    template: "%s · N빵 정산기",
  },
  description,
  applicationName: "N빵 정산기",
  keywords: ["N빵", "정산", "더치페이", "모임 정산", "엔빵 계산기", "회비 정산"],
  openGraph: {
    title,
    description,
    type: "website",
    locale: "ko_KR",
    siteName: "N빵 정산기",
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
  appleWebApp: {
    capable: true,
    title: "N빵 정산기",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f2f4f6",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
