"use client";

import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { apiFetch, useAuth } from "@/lib/auth/AuthProvider";
import { clientDb } from "@/lib/firebase/client";
import { formatPhone, normalizePhone, PERMISSION_KEYS, PERMISSIONS, type PermissionKey, type UserProfile } from "@/lib/types";

const PAGE = 500;

export function MembersPanel() {
  const { profile: me, can } = useAuth();
  const isAdmin = me?.role === "admin";
  const canVerify = can("welfare");
  const [members, setMembers] = useState<UserProfile[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "unverified" | "staff">("all");
  const [dutyName, setDutyName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin && !canVerify) return;
    return onSnapshot(
      query(collection(clientDb(), "users"), orderBy("createdAt", "desc"), limit(PAGE)),
      (snap) => setMembers(snap.docs.map((d) => d.data() as UserProfile)),
      () => setError("회원 목록을 불러오지 못했어요. 보안 규칙이 적용됐는지 확인해 주세요."),
    );
  }, [isAdmin, canVerify]);

  const shown = useMemo(() => {
    const term = q.trim();
    return (members ?? []).filter((m) => {
      if (filter === "unverified" && m.verified) return false;
      if (filter === "staff" && m.role === "student") return false;
      if (!term) return true;
      const digits = normalizePhone(term);
      return (
        m.name.includes(term) ||
        m.studentId.includes(term) ||
        (m.email ?? "").includes(term) ||
        (digits.length >= 4 && (m.phone ?? "").includes(digits))
      );
    });
  }, [members, q, filter]);

  if (!isAdmin && !canVerify) {
    return <p className="text-sm text-neutral-500">회원 관리는 최고관리자와 복지 권한이 있는 사람만 할 수 있어요.</p>;
  }

  async function patch(uid: string, body: Record<string, unknown>) {
    if (!isAdmin && !dutyName.trim()) {
      setError("처리하는 당번 이름을 먼저 입력해 주세요.");
      return;
    }
    setBusyUid(uid);
    setError(null);
    try {
      await apiFetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
        method: "PATCH",
        body: JSON.stringify({ ...body, dutyName: dutyName.trim() || undefined }),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyUid(null);
    }
  }

  function togglePerm(m: UserProfile, k: PermissionKey) {
    const next = { ...m.permissions, [k]: !m.permissions?.[k] };
    patch(m.uid, { permissions: next });
  }

  return (
    <div className="space-y-4">
      {!isAdmin && (
        <label className="block max-w-xs">
          <span className="block text-sm font-semibold">당번 이름</span>
          <input className="input mt-1" value={dutyName} onChange={(e) => setDutyName(e.target.value)} placeholder="처리 기록에 남아요" />
        </label>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input sm:max-w-xs" placeholder="이름·학번·이메일·전화번호 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input sm:w-40" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">전체</option>
          <option value="unverified">미확인만</option>
          <option value="staff">집행부만</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {members === null && !error && <p className="text-sm text-neutral-500">불러오는 중…</p>}
      {members && (
        <p className="text-xs text-neutral-500">
          {shown.length}명 표시 / 전체 {members.length}명{members.length >= PAGE && ` (최근 가입 ${PAGE}명까지)`}
        </p>
      )}

      <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {shown.map((m) => (
          <li key={m.uid} className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">
                  {m.name} <span className="font-normal text-neutral-500">{m.studentId}</span>
                  {m.role === "admin" && <span className="ml-2 rounded bg-black px-1.5 py-0.5 text-[11px] text-white">최고관리자</span>}
                </p>
                <p className="truncate text-xs text-neutral-500">
                  {m.department} · {m.provider === "kakao" ? "카카오" : m.email}
                </p>
                <p className="text-sm">
                  {m.phone ? (
                    <a href={`tel:${m.phone}`} className="underline underline-offset-2">
                      {formatPhone(m.phone)}
                    </a>
                  ) : (
                    <span className="text-xs text-neutral-400">전화번호 미등록</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-semibold ${
                    m.verified ? "bg-neutral-900 text-white" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {m.verified ? (m.verifiedBy === "roster" ? "확인됨(명단)" : "확인됨") : "미확인"}
                </span>
                {m.suspended && <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">대여 정지</span>}
                <button
                  type="button"
                  disabled={busyUid === m.uid}
                  onClick={() => patch(m.uid, { verified: !m.verified })}
                  className="btn-outline px-2.5 py-1 text-xs"
                >
                  {m.verified ? "확인 취소" : "학생증 확인"}
                </button>
              </div>
            </div>

            {isAdmin && m.role !== "admin" && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {PERMISSION_KEYS.map((k) => (
                  <label key={k} className="flex items-center gap-1.5" title={PERMISSIONS[k].desc}>
                    <input
                      type="checkbox"
                      checked={m.permissions?.[k] === true}
                      disabled={busyUid === m.uid}
                      onChange={() => togglePerm(m, k)}
                    />
                    {PERMISSIONS[k].label}
                  </label>
                ))}
                <label className="flex items-center gap-1.5 text-red-700">
                  <input
                    type="checkbox"
                    checked={m.suspended}
                    disabled={busyUid === m.uid}
                    onChange={() => patch(m.uid, { suspended: !m.suspended })}
                  />
                  대여 정지
                </label>
              </div>
            )}
          </li>
        ))}
      </ul>

      {isAdmin && (
        <details className="text-sm text-neutral-600">
          <summary className="cursor-pointer font-semibold">권한 설명</summary>
          <ul className="mt-2 space-y-1">
            {PERMISSION_KEYS.map((k) => (
              <li key={k}>
                <b>{PERMISSIONS[k].label}</b>: {PERMISSIONS[k].desc}
              </li>
            ))}
          </ul>
          <p className="mt-2">학생회실 공용 계정에는 복지 권한만 주세요. 공용 계정으로 처리하면 당번 이름을 함께 기록해요.</p>
        </details>
      )}
    </div>
  );
}
