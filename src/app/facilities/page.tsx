"use client";

import { orderBy, where } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useCollection, useDocument } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import {
  addDays,
  BOOK_AHEAD_DAYS,
  dateLabel,
  hhmm,
  kstParts,
  RESERVATION_STATUS_LABEL,
  SLOT_MIN,
  weekdayOf,
  type Facility,
  type FacilityDay,
  type Reservation,
} from "@/lib/welfare";
import { createReservation, reservationAction } from "@/lib/welfare-api";

export default function FacilitiesPage() {
  const { user, profile, can } = useAuth();
  const now = useNow();
  const { data: all, error } = useCollection<Facility>("facilities", [orderBy("createdAt", "asc")], "all");
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const list = all?.filter((f) => f.visible);
  const facility = list?.find((f) => f.id === picked) ?? list?.[0];
  const today = now ? kstParts(now).date : null;
  const date = pickedDate ?? today;

  return (
    <div>
      <PageHeader title="시설예약" desc="빈 시간을 골라 바로 예약해요. 승인 없이 확정돼요." />
      <div className="mb-6 flex flex-wrap gap-2">
        {can("welfare") && <Link href="/facilities/manage" className="btn-primary">예약 현황</Link>}
        {profile?.role === "admin" && <Link href="/facilities/admin" className="btn-outline">시설 관리</Link>}
      </div>

      {user && profile && <MyReservations uid={user.uid} now={now} />}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {!list || !today || !date ? (
        <Loading />
      ) : list.length === 0 || !facility ? (
        <Empty>아직 예약할 수 있는 시설이 없어요.</Empty>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {list.map((f) => (
              <button
                key={f.id}
                className={f.id === facility.id ? "btn-primary" : "btn-outline"}
                onClick={() => setPicked(f.id)}
              >
                {f.name}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-neutral-200 p-4 text-sm">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span className="font-semibold">{facility.name}</span>
              {facility.location && <span className="text-neutral-600">{facility.location}</span>}
              <span className="text-neutral-500">
                {hhmm(facility.openMin)}~{hhmm(facility.closeMin)} · 최대 {facility.maxMin / 60}시간
                {facility.weekdaysOnly && " · 평일만"}
              </span>
            </div>
            {facility.description && <p className="mt-2 whitespace-pre-wrap text-neutral-600">{facility.description}</p>}
          </div>

          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {Array.from({ length: BOOK_AHEAD_DAYS }, (_, i) => addDays(today, i)).map((d) => {
              const closed = facility.weekdaysOnly && [0, 6].includes(weekdayOf(d));
              return (
                <button
                  key={d}
                  disabled={closed}
                  onClick={() => setPickedDate(d)}
                  className={`shrink-0 rounded-md border px-3 py-2 text-sm ${
                    d === date ? "border-black bg-black text-white" : "border-neutral-300"
                  } disabled:opacity-30`}
                >
                  {i18nDay(d, today)}
                </button>
              );
            })}
          </div>

          <Booking key={`${facility.id}/${date}`} facility={facility} date={date} now={now} signedIn={!!user} hasProfile={!!profile} />
        </div>
      )}
    </div>
  );
}

function i18nDay(d: string, today: string) {
  return d === today ? `오늘 ${dateLabel(d)}` : dateLabel(d);
}

function Booking({
  facility,
  date,
  now,
  signedIn,
  hasProfile,
}: {
  facility: Facility;
  date: string;
  now: number;
  signedIn: boolean;
  hasProfile: boolean;
}) {
  const { data: day } = useDocument<FacilityDay>(`facilities/${facility.id}/days`, date);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [purpose, setPurpose] = useState("");
  const [headcount, setHeadcount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (day === undefined) return <Loading />;
  const booked = Object.values(day?.slots ?? {});
  const nowParts = kstParts(now);
  const slots: number[] = [];
  for (let m = facility.openMin; m < facility.closeMin; m += SLOT_MIN) slots.push(m);
  const isBooked = (m: number) => booked.some((b) => b.s < m + SLOT_MIN && m < b.e);
  const isPast = (m: number) => date === nowParts.date && m <= nowParts.minutes;

  function pick(m: number) {
    setMsg(null);
    if (start === null || end !== null || m < start) {
      setStart(m);
      setEnd(null);
      return;
    }
    const e = m + SLOT_MIN;
    if (e - start > facility.maxMin) {
      setMsg({ ok: false, text: `한 번에 최대 ${facility.maxMin / 60}시간까지 예약할 수 있어요.` });
      return;
    }
    for (let x = start; x < e; x += SLOT_MIN) {
      if (isBooked(x)) {
        setMsg({ ok: false, text: "중간에 이미 예약된 시간이 있어요." });
        return;
      }
    }
    setEnd(e);
  }

  const selEnd = end ?? (start !== null ? start + SLOT_MIN : null);
  const inSel = (m: number) => start !== null && selEnd !== null && m >= start && m < selEnd;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (start === null || selEnd === null) return;
    setBusy(true);
    setMsg(null);
    try {
      await createReservation({
        facilityId: facility.id,
        date,
        startMin: start,
        endMin: selEnd,
        purpose,
        headcount: Number(headcount),
      });
      setMsg({ ok: true, text: `${dateLabel(date)} ${hhmm(start)}~${hhmm(selEnd)} 예약됐어요.` });
      setStart(null);
      setEnd(null);
      setPurpose("");
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-600">시작 시간을 누르고, 끝나는 칸을 한 번 더 누르면 여러 칸이 선택돼요.</p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-8">
        {slots.map((m) => {
          const taken = isBooked(m);
          const past = isPast(m);
          return (
            <button
              key={m}
              type="button"
              disabled={taken || past}
              onClick={() => pick(m)}
              className={`rounded-md border px-1 py-2 text-sm tabular-nums ${
                inSel(m)
                  ? "border-black bg-black text-white"
                  : taken
                    ? "border-neutral-200 bg-neutral-100 text-neutral-400 line-through"
                    : past
                      ? "border-neutral-100 text-neutral-300"
                      : "border-neutral-300 hover:border-black"
              }`}
            >
              {hhmm(m)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-neutral-500">회색 줄 그어진 칸은 이미 예약된 시간이에요.</p>

      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}

      {start !== null && selEnd !== null && (
        !signedIn ? (
          <Link href="/login?next=/facilities" className="btn-primary">로그인하고 예약</Link>
        ) : (
          <form onSubmit={submit} className="max-w-xl space-y-3 rounded-lg border-2 border-black p-4">
            <p className="font-semibold">
              {dateLabel(date)} {hhmm(start)}~{hhmm(selEnd)} ({(selEnd - start) / 60}시간)
            </p>
            <label className="block">
              <span className="block text-sm font-semibold">사용 목적</span>
              <input className="input mt-1" value={purpose} onChange={(e) => setPurpose(e.target.value)} required maxLength={100} placeholder="예: 조별과제 회의" />
            </label>
            <label className="block">
              <span className="block text-sm font-semibold">인원</span>
              <input className="input mt-1 w-28" type="number" min={1} max={300} value={headcount} onChange={(e) => setHeadcount(e.target.value)} required />
            </label>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={busy || !hasProfile}>{busy ? "예약 중…" : "예약하기"}</button>
              <button type="button" className="btn-outline" onClick={() => { setStart(null); setEnd(null); }}>다시 고르기</button>
            </div>
          </form>
        )
      )}
    </div>
  );
}

function MyReservations({ uid, now }: { uid: string; now: number }) {
  const { data } = useCollection<Reservation>("reservations", [where("uid", "==", uid)], uid);
  const [busy, setBusy] = useState(false);
  if (!data || !now) return null;
  const p = kstParts(now);
  const upcoming = data
    .filter((r) => r.status === "confirmed" && (r.date > p.date || (r.date === p.date && r.endMin > p.minutes)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);
  const past = data
    .filter((r) => !upcoming.includes(r))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startMin - a.startMin)
    .slice(0, 5);
  if (!data.length) return null;

  async function cancel(r: Reservation) {
    if (!confirm(`${r.facilityName} ${dateLabel(r.date)} ${hhmm(r.startMin)} 예약을 취소할까요?`)) return;
    setBusy(true);
    try {
      await reservationAction(r.id, "cancel");
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-8">
      <h2 className="mb-2 text-sm font-semibold">내 예약</h2>
      {upcoming.length > 0 && (
        <ul className="space-y-2">
          {upcoming.map((r) => {
            const started = r.date === p.date && r.startMin <= p.minutes;
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-black p-3 text-sm">
                <span className="font-semibold">{r.facilityName}</span>
                <span>
                  {dateLabel(r.date)} {hhmm(r.startMin)}~{hhmm(r.endMin)}
                </span>
                <span className="text-neutral-500">{r.purpose}</span>
                {!started && (
                  <button className="btn-outline ml-auto" onClick={() => cancel(r)} disabled={busy}>예약 취소</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {past.length > 0 && (
        <ul className="mt-2 divide-y divide-neutral-100 text-sm text-neutral-500">
          {past.map((r) => (
            <li key={r.id} className="flex justify-between gap-2 py-1.5">
              <span>{r.facilityName}</span>
              <span>
                {dateLabel(r.date)} {hhmm(r.startMin)} · {r.status === "confirmed" ? "이용 완료" : RESERVATION_STATUS_LABEL[r.status]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
