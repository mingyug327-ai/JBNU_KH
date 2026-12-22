"use client";

import Link from "next/link";
import { useState } from "react";
import { RequireLogin } from "@/components/RequireLogin";
import { useAuth } from "@/lib/auth/AuthProvider";
import { MembersPanel } from "./MembersPanel";
import { RosterPanel } from "./RosterPanel";

export default function AdminPage() {
  return (
    <RequireLogin staff>
      <Content />
    </RequireLogin>
  );
}

function Content() {
  const { profile, can } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [tab, setTab] = useState<"members" | "roster">("members");

  return (
    <div className="py-10">
      <h1 className="text-2xl font-bold">관리자</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isAdmin ? "최고관리자" : "집행부"} · {profile?.name}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {QUICK.filter((q) => can(q.perm)).map((q) => (
          <Link key={q.href} href={q.href} className="btn-outline">
            {q.label}
          </Link>
        ))}
      </div>

      <div className="mt-8 flex gap-1 border-b border-neutral-200">
        <TabButton active={tab === "members"} onClick={() => setTab("members")}>
          회원·권한
        </TabButton>
        {isAdmin && (
          <TabButton active={tab === "roster"} onClick={() => setTab("roster")}>
            명단 업로드
          </TabButton>
        )}
      </div>

      <div className="mt-6">{tab === "roster" && isAdmin ? <RosterPanel /> : <MembersPanel />}</div>
    </div>
  );
}

/** 권한별 바로가기 */
const QUICK = [
  { perm: "welfare", href: "/rental/manage", label: "대여 처리" },
  { perm: "welfare", href: "/rental/items", label: "물품 관리" },
  { perm: "welfare", href: "/facilities/manage", label: "예약 현황" },
  { perm: "welfare", href: "/facilities/admin", label: "시설 관리" },
  { perm: "welfare", href: "/lost", label: "분실물 등록" },
  { perm: "promo", href: "/partners", label: "제휴·홍보 등록" },
  { perm: "promo", href: "/notices/new", label: "공지 쓰기" },
  { perm: "finance", href: "/ledger/new", label: "회계내역 등록" },
  { perm: "event", href: "/calendar/manage", label: "일정·행사 관리" },
] as const;

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
        active ? "border-black" : "border-transparent text-neutral-500"
      }`}
    >
      {children}
    </button>
  );
}
