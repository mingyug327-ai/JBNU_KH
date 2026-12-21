"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import type { PermissionKey } from "@/lib/types";

/**
 * 로그인(그리고 첫 정보 입력)을 마친 사람만 children을 본다.
 * staff: 집행부 이상만, perm: 해당 권한(또는 최고관리자)만, admin: 최고관리자만.
 */
export function RequireLogin({
  children,
  staff,
  perm,
  admin,
}: {
  children: ReactNode;
  staff?: boolean;
  perm?: PermissionKey;
  admin?: boolean;
}) {
  const { loading, user, profile, can, configured } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && configured) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, configured, pathname, router]);

  if (!configured) return <Notice>로그인 설정이 아직 끝나지 않았어요.</Notice>;
  if (loading || !user || !profile) return <Notice>불러오는 중…</Notice>;
  if (admin && profile.role !== "admin") return <Notice>최고관리자만 볼 수 있어요.</Notice>;
  if (staff && profile.role === "student") return <Notice>집행부만 볼 수 있어요.</Notice>;
  if (perm && !can(perm)) return <Notice>이 메뉴를 관리할 권한이 없어요.</Notice>;
  return <>{children}</>;
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="py-24 text-center text-sm text-neutral-500">{children}</p>;
}
