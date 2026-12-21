"use client";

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
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [tab, setTab] = useState<"members" | "roster">("members");

  return (
    <div className="py-10">
      <h1 className="text-2xl font-bold">관리자</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isAdmin ? "최고관리자" : "집행부"} · {profile?.name}
      </p>

      <div className="mt-6 flex gap-1 border-b border-neutral-200">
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
