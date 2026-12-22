"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { RequireLogin } from "@/components/RequireLogin";
import type { Registration } from "@/lib/events";
import { useCollection } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import {
  dateLabel,
  hhmm,
  kstParts,
  RENTAL_STATUS_LABEL,
  RESERVATION_STATUS_LABEL,
  rentalState,
  timeLabel,
  type Rental,
  type Reservation,
} from "@/lib/welfare";
import { apiFetch, useAuth } from "@/lib/auth/AuthProvider";
import { formatPhone, normalizePhone, PERMISSION_KEYS, PERMISSIONS, PHONE_PATTERN } from "@/lib/types";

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
        <Row label="휴대폰" value={<PhoneField current={profile.phone} />} />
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

      <MyActivity uid={profile.uid} />

      <button type="button" onClick={logout} className="btn-outline mt-10 w-full">
        로그아웃
      </button>
    </div>
  );
}

function PhoneField({ current }: { current?: string }) {
  const [editing, setEditing] = useState(!current);
  const [value, setValue] = useState(current ? formatPhone(current) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!PHONE_PATTERN.test(normalizePhone(value))) {
      setError("예: 010-1234-5678");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/profile", { method: "PATCH", body: JSON.stringify({ phone: value }) });
      setEditing(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <span className="flex items-center gap-3">
        {formatPhone(current)}
        <button type="button" onClick={() => setEditing(true)} className="text-xs text-neutral-500 underline">
          바꾸기
        </button>
      </span>
    );
  }
  return (
    <form onSubmit={save} className="space-y-1">
      <div className="flex gap-2">
        <input
          className="input py-1.5"
          type="tel"
          inputMode="tel"
          aria-label="휴대폰 번호"
          placeholder="010-1234-5678"
          maxLength={13}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" disabled={busy} className="btn-primary shrink-0 px-3 py-1.5 text-xs">
          저장
        </button>
      </div>
      {!current && <p className="text-xs text-amber-700">대여·예약 연락을 위해 등록해 주세요.</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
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

function MyActivity({ uid }: { uid: string }) {
  const now = useNow();
  const rentals = useCollection<Rental>("rentals", [where("uid", "==", uid)], uid).data;
  const reservations = useCollection<Reservation>("reservations", [where("uid", "==", uid)], uid).data;
  const regs = useCollection<Registration>("registrations", [where("uid", "==", uid)], uid).data;
  if (!now) return null;
  const today = kstParts(now).date;

  return (
    <div className="mt-10 space-y-8">
      <Section title="복지물품 대여" href="/rental" items={rentals && [...rentals].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10).map((r) => {
        const st = rentalState(r, now);
        const overdue = st === "out" && r.dueDate && r.dueDate < today;
        return (
          <li key={r.id} className="flex justify-between gap-3 py-2">
            <span>{r.itemName}</span>
            <span className={overdue ? "font-semibold text-red-600" : "text-neutral-500"}>
              {RENTAL_STATUS_LABEL[st]}
              {st === "out" && r.dueDate ? ` · ${dateLabel(r.dueDate)}까지` : ` · ${timeLabel(r.createdAt)}`}
            </span>
          </li>
        );
      })} />
      <Section title="시설예약" href="/facilities" items={reservations && [...reservations].sort((a, b) => b.date.localeCompare(a.date) || b.startMin - a.startMin).slice(0, 10).map((r) => (
        <li key={r.id} className="flex justify-between gap-3 py-2">
          <span>{r.facilityName}</span>
          <span className="text-neutral-500">
            {dateLabel(r.date)} {hhmm(r.startMin)}~{hhmm(r.endMin)} · {r.status === "confirmed" && r.date < today ? "이용 완료" : RESERVATION_STATUS_LABEL[r.status]}
          </span>
        </li>
      ))} />
      <Section title="행사 신청" href="/calendar" items={regs && [...regs].sort((a, b) => b.eventDate.localeCompare(a.eventDate)).slice(0, 10).map((r) => (
        <li key={r.id} className="flex justify-between gap-3 py-2">
          <span>{r.eventTitle}</span>
          <span className="text-neutral-500">{dateLabel(r.eventDate)}</span>
        </li>
      ))} />
    </div>
  );
}

function Section({ title, href, items }: { title: string; href: string; items: ReactNode[] | null }) {
  return (
    <section>
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">{title}</h2>
        <Link href={href} className="text-xs text-neutral-500 underline">바로가기</Link>
      </div>
      {items === null ? (
        <p className="mt-2 text-sm text-neutral-400">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-400">내역이 없어요.</p>
      ) : (
        <ul className="mt-1 divide-y divide-neutral-100 text-sm">{items}</ul>
      )}
    </section>
  );
}
