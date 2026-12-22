"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthProvider";

/** 전화번호 칸이 생기기 전에 가입한 사람에게 등록을 안내한다. */
export function PhoneReminder() {
  const { profile } = useAuth();
  const path = usePathname();
  if (!profile || profile.phone || path.startsWith("/mypage") || path.startsWith("/onboarding")) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50 text-sm text-amber-900">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <span>대여·예약 연락을 위해 휴대폰 번호를 등록해 주세요.</span>
        <Link href="/mypage" className="font-semibold underline underline-offset-2">
          등록하기
        </Link>
      </div>
    </div>
  );
}
