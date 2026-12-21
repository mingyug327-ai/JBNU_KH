"use client";

import { collection, getDocs, orderBy, query, where } from "firebase/firestore";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth/AuthProvider";
import {
  formatDate,
  semesterLabel,
  semesterOf,
  todayKST,
  won,
  type LedgerEntry,
  type LedgerRevision,
} from "@/lib/content";
import { clientDb } from "@/lib/firebase/client";
import { useCollection } from "@/lib/hooks/firestore";

export function LedgerView() {
  const { can } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const current = semesterOf(todayKST());
  const semester = /^\d{4}-[12]$/.test(params.get("semester") ?? "") ? params.get("semester")! : current;
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");

  const { data, error } = useCollection<LedgerEntry>(
    "ledger",
    [where("semester", "==", semester)],
    semester,
  );
  // 복합 색인 없이 쓰려고 정렬은 화면에서 한다.
  const sorted = data ? [...data].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) : null;

  const income = (data ?? []).filter((e) => e.type === "income").reduce((s, e) => s + e.amount, 0);
  const expense = (data ?? []).filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const list = (sorted ?? []).filter((e) => filter === "all" || e.type === filter);

  const byCategory = new Map<string, number>();
  for (const e of data ?? []) {
    if (e.type !== "expense") continue;
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
  }
  const cats = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  const [y, t] = semester.split("-").map(Number);
  const prev = t === 1 ? `${y - 1}-2` : `${y}-1`;
  const next = t === 1 ? `${y}-2` : `${y + 1}-1`;

  return (
    <div>
      <PageHeader
        title="회계내역"
        desc="학생회비 수입과 지출을 건별로 공개해요."
        action={can("finance") ? { href: "/ledger/new", label: "내역 등록" } : null}
      />

      <div className="flex items-center justify-center gap-4">
        <button type="button" className="px-3 py-1 text-lg" onClick={() => router.replace(`/ledger?semester=${prev}`)} aria-label="이전 학기">
          ‹
        </button>
        <span className="min-w-32 text-center font-bold">{semesterLabel(semester)}</span>
        <button
          type="button"
          className="px-3 py-1 text-lg disabled:opacity-20"
          disabled={semester >= current}
          onClick={() => router.replace(`/ledger?semester=${next}`)}
          aria-label="다음 학기"
        >
          ›
        </button>
      </div>

      <dl className="mt-6 grid grid-cols-3 divide-x divide-neutral-200 rounded-lg border border-neutral-200 text-center">
        <Stat label="수입" value={won(income)} />
        <Stat label="지출" value={won(expense)} />
        <Stat label="잔액" value={won(income - expense)} strong />
      </dl>

      {cats.length > 0 && (
        <div className="mt-4 space-y-1.5">
          {cats.map(([c, v]) => (
            <div key={c} className="flex items-center gap-3 text-xs">
              <span className="w-20 shrink-0 truncate text-neutral-600">{c}</span>
              <div className="h-2 flex-1 bg-neutral-100">
                <div className="h-2 bg-neutral-800" style={{ width: `${(v / expense) * 100}%` }} />
              </div>
              <span className="w-24 shrink-0 text-right tabular-nums">{won(v)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 flex gap-1">
        {(["all", "income", "expense"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === f ? "border-black bg-black text-white" : "border-neutral-300"}`}
          >
            {f === "all" ? "전체" : f === "income" ? "수입" : "지출"}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <div className="mt-3">
        {!data ? (
          <Loading />
        ) : list.length === 0 ? (
          <Empty>이 학기에 올린 내역이 없어요.</Empty>
        ) : (
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {list.map((e) => (
              <Entry key={e.id} e={e} canEdit={can("finance")} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="px-2 py-4">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className={`mt-1 text-sm tabular-nums md:text-base ${strong ? "font-bold" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}

function Entry({ e, canEdit }: { e: LedgerEntry; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<LedgerRevision[] | null>(null);

  async function toggle() {
    setOpen((v) => !v);
    if (history || e.revisions === 0) return;
    const snap = await getDocs(query(collection(clientDb(), "ledger", e.id, "history"), orderBy("at", "desc")));
    setHistory(snap.docs.map((d) => ({ ...(d.data() as Omit<LedgerRevision, "id">), id: d.id })));
  }

  return (
    <li className="py-3">
      <button type="button" onClick={toggle} className="flex w-full items-start gap-3 text-left">
        <span className="w-12 shrink-0 pt-0.5 text-xs text-neutral-500">{e.date.slice(5).replace("-", ".")}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{e.description}</span>
          <span className="text-xs text-neutral-500">
            {e.category}
            {e.receipts?.length > 0 && ` · 영수증 ${e.receipts.length}`}
            {e.revisions > 0 && <span className="text-amber-700"> · 수정 {e.revisions}회</span>}
          </span>
        </span>
        <span className={`shrink-0 text-sm font-semibold tabular-nums ${e.type === "income" ? "" : "text-neutral-700"}`}>
          {e.type === "income" ? "+" : "−"}
          {won(e.amount)}
        </span>
      </button>

      {open && (
        <div className="ml-15 mt-3 space-y-3 rounded-md bg-neutral-50 p-3 text-sm">
          {e.receipts?.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {e.receipts.map((r) =>
                r.contentType.startsWith("image/") ? (
                  <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.url} alt={r.name} className="h-24 w-24 rounded border border-neutral-200 object-cover" loading="lazy" />
                  </a>
                ) : (
                  <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="underline">
                    📎 {r.name}
                  </a>
                ),
              )}
            </div>
          ) : (
            <p className="text-neutral-500">첨부된 영수증이 없어요.</p>
          )}
          <p className="text-xs text-neutral-500">
            등록 {formatDate(e.createdAt)} · {e.authorName}
          </p>
          {e.revisions > 0 && (
            <div>
              <p className="text-xs font-semibold">수정 이력</p>
              {!history ? (
                <p className="text-xs text-neutral-500">불러오는 중…</p>
              ) : (
                <ul className="mt-1 space-y-1 text-xs text-neutral-600">
                  {history.map((h) => (
                    <li key={h.id}>
                      {formatDate(h.at)} {h.byName}: {h.reason} (이전: {h.before.date} · {h.before.category} · {h.before.description} ·{" "}
                      {won(h.before.amount)})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {canEdit && (
            <Link href={`/ledger/${e.id}/edit`} className="btn-outline px-3 py-1.5 text-xs">
              수정
            </Link>
          )}
        </div>
      )}
    </li>
  );
}
