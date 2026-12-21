"use client";

import { RequireLogin } from "@/components/RequireLogin";
import { useAuth } from "@/lib/auth/AuthProvider";
import { PERMISSION_KEYS, PERMISSIONS } from "@/lib/types";

export default function MyPage() {
  return (
    <RequireLogin>
      <Content />
    </RequireLogin>
  );
}

function Content() {
  const { profile, logout } = useAuth();
  if (!profile) return null;
  const perms = PERMISSION_KEYS.filter((k) => profile.permissions?.[k]);

  return (
    <div className="mx-auto max-w-lg py-12">
      <h1 className="text-2xl font-bold">마이페이지</h1>
      <dl className="mt-6 divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        <Row label="이름" value={profile.name} />
        <Row label="학번" value={profile.studentId} />
        <Row label="학과" value={profile.department} />
        <Row label="로그인" value={profile.provider === "kakao" ? "카카오" : `구글 (${profile.email ?? ""})`} />
        <Row
          label="재학 확인"
          value={
            profile.verified ? (
              <span className="font-semibold">확인됨</span>
            ) : (
              <span className="text-amber-700">미확인 · 학생회실에서 학생증을 보여 주면 확인돼요</span>
            )
          }
        />
        {profile.role !== "student" && (
          <Row
            label="관리 권한"
            value={profile.role === "admin" ? "최고관리자" : perms.map((k) => PERMISSIONS[k].label).join(", ")}
          />
        )}
      </dl>

      <section className="mt-10">
        <h2 className="font-bold">내 신청 내역</h2>
        <p className="mt-2 rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-500">
          대여·예약·행사 신청 기능이 열리면 여기에 보여요.
        </p>
      </section>

      <button type="button" onClick={logout} className="btn-outline mt-10 w-full">
        로그아웃
      </button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-4 px-4 py-3 text-sm">
      <dt className="w-20 shrink-0 text-neutral-500">{label}</dt>
      <dd className="min-w-0 break-all">{value}</dd>
    </div>
  );
}
