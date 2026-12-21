"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { SERVICES } from "@/lib/menu";

export function Header() {
  const { user, profile, loading } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isStaff = profile && profile.role !== "student";

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="경상대학 학생회 홈">
          <Image src="/brand/mark-black.png" alt="" width={26} height={30} priority />
          <span className="text-[15px] font-bold tracking-tight">전북대 경상대학 학생회</span>
        </Link>

        <nav className="hidden items-center gap-5 text-sm md:flex">
          {SERVICES.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className={pathname.startsWith(m.href) ? "font-bold" : "text-neutral-600 hover:text-black"}
            >
              {m.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {!loading && (user ? (
            <Link href="/mypage" className="hidden text-sm font-semibold md:inline">
              {profile?.name ?? "내 정보"}
            </Link>
          ) : (
            <Link href="/login" className="hidden text-sm font-semibold md:inline">
              로그인
            </Link>
          ))}
          {isStaff && (
            <Link href="/admin" className="hidden rounded border border-black px-2 py-1 text-xs font-bold md:inline">
              관리
            </Link>
          )}
          <button
            type="button"
            className="-mr-2 p-2 md:hidden"
            aria-label="메뉴 열기"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-neutral-200 bg-white md:hidden" onClick={() => setOpen(false)}>
          <ul className="mx-auto max-w-5xl divide-y divide-neutral-100 px-4">
            {SERVICES.map((m) => (
              <li key={m.href}>
                <Link href={m.href} className="block py-3 text-[15px]">
                  {m.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={user ? "/mypage" : "/login"} className="block py-3 text-[15px] font-semibold">
                {user ? "마이페이지" : "로그인"}
              </Link>
            </li>
            {isStaff && (
              <li>
                <Link href="/admin" className="block py-3 text-[15px] font-semibold">
                  관리자
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

/** 주소 정보를 읽기 전 미리 그려 두는 머리글 */
export function HeaderFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95">
      <div className="mx-auto flex h-14 max-w-5xl items-center px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="경상대학 학생회 홈">
          <Image src="/brand/mark-black.png" alt="" width={26} height={30} priority />
          <span className="text-[15px] font-bold tracking-tight">전북대 경상대학 학생회</span>
        </Link>
      </div>
    </header>
  );
}
