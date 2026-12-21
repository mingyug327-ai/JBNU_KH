"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";

/** 로그인했지만 이름·학번·학과를 아직 안 넣었으면 입력 화면으로 보낸다. */
export function OnboardingGate() {
  const { loading, user, profile } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading || !user || profile) return;
    if (pathname.startsWith("/onboarding") || pathname.startsWith("/login")) return;
    router.replace(`/onboarding?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, profile, pathname, router]);

  return null;
}
