"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { useAuth } from "@/lib/auth/AuthProvider";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import {
  LEDGER_CATEGORIES,
  semesterLabel,
  semesterOf,
  todayKST,
  won,
  type FileRef,
  type LedgerEntry,
  type LedgerType,
} from "@/lib/content";

export function LedgerForm({ initial }: { initial?: LedgerEntry }) {
  const router = useRouter();
  const { profile } = useAuth();
  const [type, setType] = useState<LedgerType>(initial?.type ?? "expense");
  const [date, setDate] = useState(initial?.date ?? todayKST());
  const [semesterInput, setSemester] = useState<string | null>(initial?.semester ?? null);
  const [category, setCategory] = useState(initial?.category ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [receipts, setReceipts] = useState<FileRef[]>(initial?.receipts ?? []);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const semester = semesterInput ?? semesterOf(date);
  const amountNum = Number(amount.replace(/[^0-9]/g, ""));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { type, date, semester, category, description, amount: amountNum, receipts };
      if (initial) await updateContent("ledger", initial.id, { ...data, reason });
      else await createContent("ledger", data);
      router.push(`/ledger?semester=${semester}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial || !confirm("이 내역을 완전히 지울까요? 잘못 올린 경우에만 지워 주세요.")) return;
    setBusy(true);
    try {
      await deleteContent("ledger", initial.id);
      router.push("/ledger");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-5">
      <fieldset className="flex gap-2">
        {(["income", "expense"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`flex-1 rounded-md border py-2.5 text-sm font-semibold ${type === t ? "border-black bg-black text-white" : "border-neutral-300"}`}
          >
            {t === "income" ? "수입" : "지출"}
          </button>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-sm font-semibold">날짜</span>
          <input type="date" className="input mt-1" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">학기</span>
          <select className="input mt-1" value={semester} onChange={(e) => setSemester(e.target.value)}>
            {semesterOptions(semesterOf(date)).map((s) => (
              <option key={s} value={s}>
                {semesterLabel(s)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="block text-sm font-semibold">항목</span>
        <input className="input mt-1" value={category} onChange={(e) => setCategory(e.target.value)} required maxLength={30} list="ledger-cats" />
        <datalist id="ledger-cats">
          {LEDGER_CATEGORIES[type].map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">내용</span>
        <input
          className="input mt-1"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          maxLength={300}
          placeholder={type === "expense" ? "예: 개강총회 간식 구입 (○○마트)" : "예: 2학기 학생회비 납부분"}
        />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">금액 (원)</span>
        <input className="input mt-1" value={amount} onChange={(e) => setAmount(e.target.value)} required inputMode="numeric" placeholder="0" />
        {amountNum > 0 && <span className="text-xs text-neutral-500">{won(amountNum)}</span>}
      </label>
      <FileUpload collection="ledger" value={receipts} onChange={setReceipts} accept="image/*,application/pdf" label="영수증 (사진·PDF)" />
      {initial && (
        <label className="block">
          <span className="block text-sm font-semibold">수정 사유</span>
          <input
            className="input mt-1"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            maxLength={200}
            placeholder="예: 금액 오타 수정"
          />
          <span className="text-xs text-neutral-500">고치기 전 내용과 사유가 수정 이력으로 공개돼요.</span>
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {initial ? "수정 저장" : "등록"}
        </button>
        <button type="button" className="btn-outline" onClick={() => router.back()} disabled={busy}>
          취소
        </button>
        {initial && profile?.role === "admin" && (
          <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>
            삭제
          </button>
        )}
      </div>
    </form>
  );
}

function semesterOptions(center: string): string[] {
  const [y] = center.split("-").map(Number);
  if (!y) return [center];
  return [`${y - 1}-1`, `${y - 1}-2`, `${y}-1`, `${y}-2`, `${y + 1}-1`];
}
