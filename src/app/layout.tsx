import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Header, HeaderFallback } from "@/components/Header";
import { PhoneReminder } from "@/components/PhoneReminder";
import { OnboardingGate } from "@/components/OnboardingGate";
import { AuthProvider } from "@/lib/auth/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "전북대학교 경상대학 학생회 백",
    template: "%s | 경상대학 학생회",
  },
  description: "경대인의 색을 백으로. 복지물품 대여, 시설예약, 분실물, 회계내역, 제휴, 공지를 한곳에서.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh flex-col antialiased">
        <AuthProvider>
          <Suspense>
            <OnboardingGate />
          </Suspense>
          <Suspense fallback={<HeaderFallback />}>
            <Header />
          </Suspense>
          <Suspense fallback={null}>
            <PhoneReminder />
          </Suspense>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4">{children}</main>
          <footer className="mt-16 border-t border-neutral-200 py-8 text-xs leading-relaxed text-neutral-500">
            <div className="mx-auto max-w-5xl px-4">
              <p className="font-semibold text-neutral-700">전북대학교 경상대학 제59대 학생회 「백」</p>
              <p>학생회실 운영: 월~금 09:00~18:00 (휴게 13:00~14:00)</p>
              <p>
                문의: 김민규{" "}
                <a href="tel:01076840416" className="underline underline-offset-2">
                  010-7684-0416
                </a>
              </p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
