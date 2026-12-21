"use client";

import { orderBy, where } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useCollection } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import {
  availableCount,
  dateLabel,
  HOLD_MINUTES,
  kstParts,
  OFFICE_HOURS_TEXT,
  RENTAL_STATUS_LABEL,
  rentalState,
  rentalWindow,
  timeLabel,
  type Item,
  type Rental,
} from "@/lib/welfare";
import { rentalAction, requestRental } from "@/lib/welfare-api";

export default function RentalPage() {
  const { user, profile, can } = useAuth();
  const now = useNow();
  const { data: items, error } = useCollection<Item>("items", [orderBy("createdAt", "asc")], "all");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const win = now ? rentalWindow(now) : null;
  const list = items?.filter((i) => i.visible);

  async function apply(item: Item) {
    if (!confirm(`${item.name}을(를) 신청할까요?\n신청 후 ${HOLD_MINUTES}분 안에 학생회실로 와서 학생증을 보여 주세요. 안 오면 자동으로 취소돼요.`)) return;
    setBusy(item.id);
    setMsg(null);
    try {
      await requestRental(item.id);
      setMsg({ ok: true, text: `신청됐어요. ${HOLD_MINUTES}분 안에 학생회실로 와 주세요.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader title="복지물품 대여" desc="신청하고 10분 안에 학생회실에 오면 바로 빌려 가요." />

      <div className="mb-6 flex flex-wrap gap-2">
        {can("welfare") && <Link href="/rental/manage" className="btn-primary">대여 처리</Link>}
        {profile?.role === "admin" && <Link href="/rental/items" className="btn-outline">물품 관리</Link>}
      </div>

      <div className="mb-6 rounded-lg border border-neutral-300 p-4 text-sm">
        <p className="font-semibold">
          {win === null ? "운영시간 확인 중…" : win.open ? "지금 신청할 수 있어요" : "지금은 신청할 수 없어요"}
        </p>
        <p className="mt-1 text-neutral-600">
          {win && !win.open ? win.reason : `학생회실 운영: ${OFFICE_HOURS_TEXT}`}
        </p>
        <ol className="mt-3 list-decimal space-y-0.5 pl-5 text-neutral-600">
          <li>아래에서 물품을 골라 신청해요. 물품이 {HOLD_MINUTES}분 동안 잡혀 있어요.</li>
          <li>{HOLD_MINUTES}분 안에 학생회실에 와서 학생증을 보여 주면 바로 빌려 가요.</li>
          <li>반납일까지 학생회실에 돌려주세요. 늦으면 대여가 정지될 수 있어요.</li>
        </ol>
      </div>

      {msg && <p className={`mb-4 text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      {user && profile && <MyRentals uid={user.uid} now={now} />}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {!list || !now ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>아직 등록된 물품이 없어요.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((item) => {
            const left = availableCount(item, now);
            return (
              <li key={item.id} className="flex flex-col overflow-hidden rounded-lg border border-neutral-200">
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image.url} alt="" className="aspect-[4/3] w-full bg-neutral-100 object-cover" loading="lazy" />
                )}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-semibold">{item.name}</h2>
                    <span className={`shrink-0 text-sm ${left ? "" : "text-neutral-400"}`}>
                      {left}/{item.stock}개 남음
                    </span>
                  </div>
                  {item.description && <p className="mt-1 whitespace-pre-wrap text-sm text-neutral-600">{item.description}</p>}
                  <p className="mt-2 text-xs text-neutral-500">
                    {item.loanDays ? `대여 기간 ${item.loanDays}일` : "당일 반납"}
                  </p>
                  <div className="mt-auto pt-4">
                    {!user ? (
                      <Link href="/login?next=/rental" className="btn-outline w-full">로그인하고 신청</Link>
                    ) : (
                      <button
                        className="btn-primary w-full"
                        disabled={!profile || !win?.open || left === 0 || busy !== null}
                        onClick={() => apply(item)}
                      >
                        {busy === item.id ? "신청 중…" : left === 0 ? "모두 대여 중" : "대여 신청"}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MyRentals({ uid, now }: { uid: string; now: number }) {
  const { data } = useCollection<Rental>("rentals", [where("uid", "==", uid)], uid);
  const [busy, setBusy] = useState(false);
  if (!data || !now) return null;
  const sorted = [...data].sort((a, b) => b.createdAt - a.createdAt);
  const active = sorted.filter((r) => ["held", "out"].includes(rentalState(r, now)));
  const recent = sorted.filter((r) => !active.includes(r)).slice(0, 5);
  if (!sorted.length) return null;
  const today = kstParts(now).date;

  async function cancel(r: Rental) {
    if (!confirm(`${r.itemName} 신청을 취소할까요?`)) return;
    setBusy(true);
    try {
      await rentalAction(r.id, "cancel");
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-8">
      <h2 className="mb-2 text-sm font-semibold">내 대여</h2>
      {active.length > 0 && (
        <ul className="space-y-2">
          {active.map((r) => {
            const state = rentalState(r, now);
            const left = Math.max(0, Math.floor((r.expiresAt - now) / 1000));
            const overdue = state === "out" && r.dueDate && r.dueDate < today;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-black p-3 text-sm">
                <span className="font-semibold">{r.itemName}</span>
                {state === "held" ? (
                  <>
                    <span>
                      학생회실 방문 대기 · 남은 시간{" "}
                      <b className="tabular-nums">
                        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                      </b>
                    </span>
                    <button className="btn-outline ml-auto" onClick={() => cancel(r)} disabled={busy}>
                      신청 취소
                    </button>
                  </>
                ) : (
                  <span className={overdue ? "font-semibold text-red-600" : ""}>
                    대여 중 · {r.dueDate ? `${dateLabel(r.dueDate)}까지 반납` : ""}
                    {overdue && " (반납일이 지났어요)"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {recent.length > 0 && (
        <ul className="mt-2 divide-y divide-neutral-100 text-sm text-neutral-500">
          {recent.map((r) => (
            <li key={r.id} className="flex justify-between gap-2 py-1.5">
              <span>{r.itemName}</span>
              <span>
                {RENTAL_STATUS_LABEL[rentalState(r, now)]} · {timeLabel(r.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
