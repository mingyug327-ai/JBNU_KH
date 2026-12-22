"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { DutyNameField, useDutyName } from "@/components/DutyName";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import { useCollection } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import { addDays, dateLabel, hhmm, kstParts, RESERVATION_STATUS_LABEL, type Reservation } from "@/lib/welfare";
import { reservationAction } from "@/lib/welfare-api";

export default function FacilitiesManagePage() {
  return (
    <RequireLogin perm="welfare">
      <PageHeader title="예약 현황" desc="날짜별 시설예약을 보고, 오지 않은 예약은 노쇼로 기록해요." />
      <div className="mb-4">
        <Link href="/facilities" className="text-sm text-neutral-500 underline">← 시설예약으로</Link>
      </div>
      <DutyNameField />
      <DayBoard />
    </RequireLogin>
  );
}

function DayBoard() {
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  if (!now) return <Loading />;
  const today = kstParts(now).date;
  const date = picked ?? today;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button className="btn-outline" onClick={() => setPicked(addDays(date, -1))}>←</button>
        <input type="date" className="input w-44" value={date} onChange={(e) => e.target.value && setPicked(e.target.value)} />
        <button className="btn-outline" onClick={() => setPicked(addDays(date, 1))}>→</button>
        {date !== today && <button className="text-sm underline" onClick={() => setPicked(null)}>오늘</button>}
      </div>
      <DayList key={date} date={date} now={now} />
    </div>
  );
}

function DayList({ date, now }: { date: string; now: number }) {
  const { data, error } = useCollection<Reservation>("reservations", [where("date", "==", date)], date);
  const duty = useDutyName();
  const [busy, setBusy] = useState(false);
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <Loading />;
  const p = kstParts(now);
  const list = [...data].sort((a, b) => a.facilityName.localeCompare(b.facilityName) || a.startMin - b.startMin);

  async function act(r: Reservation, action: "cancel" | "noshow") {
    if (duty.needed && !duty.name) return alert("위에 오늘 당번 이름을 먼저 적어 주세요.");
    const label = action === "cancel" ? "취소" : "노쇼로 기록";
    if (!confirm(`${r.userName}님의 ${r.facilityName} ${hhmm(r.startMin)} 예약을 ${label}할까요?`)) return;
    setBusy(true);
    try {
      await reservationAction(r.id, action, { dutyName: duty.name || undefined });
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!list.length) return <Empty>{dateLabel(date)}에는 예약이 없어요.</Empty>;
  return (
    <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
      {list.map((r) => {
        const started = r.date < p.date || (r.date === p.date && r.startMin <= p.minutes);
        return (
          <li key={r.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm ${r.status !== "confirmed" ? "text-neutral-400" : ""}`}>
            <span className="w-24 font-semibold">{r.facilityName}</span>
            <span className="tabular-nums">{hhmm(r.startMin)}~{hhmm(r.endMin)}</span>
            <span>{r.userName} · {r.studentId}</span>
            <span className="text-neutral-500">{r.purpose} · {r.headcount}명</span>
            {r.status !== "confirmed" ? (
              <span className="ml-auto text-xs">{RESERVATION_STATUS_LABEL[r.status]}</span>
            ) : (
              <span className="ml-auto flex gap-2">
                {started && <button className="btn-outline" disabled={busy} onClick={() => act(r, "noshow")}>노쇼</button>}
                <button className="btn-outline" disabled={busy} onClick={() => act(r, "cancel")}>취소</button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
