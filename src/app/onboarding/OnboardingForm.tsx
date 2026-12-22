"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, useAuth } from "@/lib/auth/AuthProvider";
import { safeNext } from "@/lib/safeNext";
import { DEPARTMENT_SUGGESTIONS, PHONE_PATTERN, STUDENT_ID_PATTERN, normalizePhone, normalizeStudentId } from "@/lib/types";

export function OnboardingForm() {
  const { loading, user, profile, logout } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [nameInput, setName] = useState<string | null>(null);
  const [studentId, setStudentId] = useState("");
  const [department, setDepartment] = useState("");
  const [phone, setPhone] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (profile) router.replace(next);
  }, [loading, user, profile, next, router]);

  // 직접 고치기 전까지는 구글 계정 이름을 채워 둔다.
  const name = nameInput ?? user?.displayName ?? "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!STUDENT_ID_PATTERN.test(normalizeStudentId(studentId))) {
      setError("학번은 숫자만 입력해 주세요.");
      return;
    }
    if (!PHONE_PATTERN.test(normalizePhone(phone))) {
      setError("휴대폰 번호를 확인해 주세요. 예: 010-1234-5678");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/profile", {
        method: "POST",
        body: JSON.stringify({ name, studentId, department, phone }),
      });
      // 회원 문서가 생기면 AuthProvider가 감지해 위 effect가 이동시킨다.
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <label className="block">
        <span className="block text-sm font-semibold">이름</span>
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={20} autoComplete="name" />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">학번</span>
        <input
          className="input mt-1"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          required
          inputMode="numeric"
          placeholder="예: 202612345"
          maxLength={12}
        />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">학과</span>
        <input
          className="input mt-1"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          required
          list="departments"
          maxLength={30}
          placeholder="예: 경영학과"
        />
        <datalist id="departments">
          {DEPARTMENT_SUGGESTIONS.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">휴대폰 번호</span>
        <input
          className="input mt-1"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="예: 010-1234-5678"
          maxLength={13}
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-neutral-700">
        <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
        <span>
          학생회 서비스 이용(대여·예약·행사 신청, 재학 확인)을 위해 이름·학번·학과·휴대폰 번호를 수집하는 데 동의해요. 번호는 대여·예약 관련 연락에만 쓰고 학생회 관리자만 봐요. 탈퇴를 요청하면 지워요.
        </span>
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !agree} className="btn-primary w-full py-3">
        {busy ? "저장 중…" : "시작하기"}
      </button>
      <button
        type="button"
        onClick={async () => {
          await logout();
          router.replace("/login");
        }}
        className="w-full text-center text-sm text-neutral-600 underline underline-offset-2"
      >
        이미 가입했나요? 다른 방법으로 로그인
      </button>
      <p className="text-xs text-neutral-500">학번은 저장한 뒤 직접 바꿀 수 없어요. 잘못 넣었으면 학생회실에 말해 주세요.</p>
    </form>
  );
}
