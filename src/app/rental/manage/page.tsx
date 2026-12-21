"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { DutyNameField, useDutyName } from "@/components/DutyName";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import { useCollection, useDocument } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import type { UserProfile } from "@/lib/types";
import { dateLabel, kstParts, timeLabel, type Rental } from "@/lib/welfare";
import { rentalAction } from "@/lib/welfare-api";

export default function RentalManagePage() {
  return (
    <RequireLogin perm="welfare">
      <PageHeader title="대여 처리" desc="학생증을 확인하고 대여·반납을 처리해요." />
      <div className="mb-4">
        <Link href="/rental" className="text-sm text-neutral-500 underline">← 대여 화면으로</Link>
      </div>
      <DutyNameField />
      <Board />
    </RequireLogin>
  );
}

function Board() {
  const now = useNow();
  const { data, error } = useCollection<Rental>("rentals", [where("status", "in", ["held", "out"])], "active");
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data || !now) return <Loading />;

  const held = data.filter((r) => r.status === "held" && r.expiresAt > now).sort((a, b) => a.createdAt - b.createdAt);
  const out = data.filter((r) => r.status === "out").sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const today = kstParts(now).date;

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 font-semibold">방문 대기 {held.length}건</h2>
        {held.length === 0 ? <Empty>기다리는 신청이 없어요.</Empty> : (
          <ul className="space-y-3">{held.map((r) => <HeldRow key={r.id} r={r} now={now} />)}</ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 font-semibold">대여 중 {out.length}건</h2>
        {out.length === 0 ? <Empty>빌려 간 물품이 없어요.</Empty> : (
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {out.map((r) => <OutRow key={r.id} r={r} overdue={!!r.dueDate && r.dueDate < today} />)}
          </ul>
        )}
      </section>
    </div>
  );
}

function useAct() {
  const duty = useDutyName();
  const [busy, setBusy] = useState(false);
  async function run(fn: (dutyName?: string) => Promise<unknown>) {
    if (duty.needed && !duty.name) {
      alert("위에 오늘 당번 이름을 먼저 적어 주세요.");
      return;
    }
    setBusy(true);
    try {
      await fn(duty.name || undefined);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}

function HeldRow({ r, now }: { r: Rental; now: number }) {
  const { data: user } = useDocument<UserProfile & { id: string }>("users", r.uid);
  const [verify, setVerify] = useState(false);
  const { busy, run } = useAct();
  const left = Math.max(0, Math.floor((r.expiresAt - now) / 1000));

  return (
    <li className="rounded-lg border-2 border-black p-4 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-base font-semibold">{r.itemName}</span>
        <span>
          {r.userName} · {r.studentId} · {r.department}
        </span>
        <span className="ml-auto tabular-nums text-neutral-500">
          남은 시간 {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {user === undefined ? null : user?.verified ? (
          <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs">재학생 확인됨</span>
        ) : (
          <label className="flex items-center gap-1.5 text-xs">
            <input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} />
            <span className="font-semibold text-amber-700">미확인 회원</span> · 학생증 확인했어요 (재학생 확인 처리)
          </label>
        )}
        {user?.suspended && <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">대여 정지 회원</span>}
      </div>
      <p className="mt-1 text-xs text-neutral-500">이름·학번이 학생증과 같은지 확인한 뒤 대여해 주세요.</p>
      <div className="mt-3 flex gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => run((dutyName) => rentalAction(r.id, "approve", { dutyName, verify }))}>
          대여 승인
        </button>
        <button
          className="btn-outline"
          disabled={busy}
          onClick={() => {
            const reason = prompt("거절 이유 (신청자에게는 '취소'로 보여요)", "학생증 불일치");
            if (reason !== null) run((dutyName) => rentalAction(r.id, "reject", { dutyName, reason }));
          }}
        >
          거절
        </button>
      </div>
    </li>
  );
}

function OutRow({ r, overdue }: { r: Rental; overdue: boolean }) {
  const { busy, run } = useAct();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
      <span className="font-semibold">{r.itemName}</span>
      <span>
        {r.userName} · {r.studentId}
      </span>
      <span className={overdue ? "font-semibold text-red-600" : "text-neutral-500"}>
        {r.dueDate ? `${dateLabel(r.dueDate)}까지` : ""}
        {overdue && " · 연체"}
      </span>
      <span className="text-xs text-neutral-400">
        {r.approvedAt ? `${timeLabel(r.approvedAt)} 대여 (${r.approvedBy})` : ""}
      </span>
      <button
        className="btn-outline ml-auto"
        disabled={busy}
        onClick={() => confirm(`${r.userName}님의 ${r.itemName} 반납을 처리할까요?`) && run((dutyName) => rentalAction(r.id, "return", { dutyName }))}
      >
        반납 처리
      </button>
    </li>
  );
}
