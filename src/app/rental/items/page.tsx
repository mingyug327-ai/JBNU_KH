"use client";

import { orderBy } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import { useCollection } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import { availableCount, type Item } from "@/lib/welfare";

export default function ItemsAdminPage() {
  return (
    <RequireLogin perm="welfare">
      <PageHeader title="물품 관리" desc="대여할 물품과 수량을 정해요. 숨기면 학생 화면에서 안 보여요." />
      <div className="mb-4">
        <Link href="/rental" className="text-sm text-neutral-500 underline">← 대여 화면으로</Link>
      </div>
      <ItemsList />
    </RequireLogin>
  );
}

function ItemsList() {
  const now = useNow();
  const { data } = useCollection<Item>("items", [orderBy("createdAt", "asc")], "all");
  const [editing, setEditing] = useState<string | null>(null);
  if (!data || !now) return <Loading />;

  return (
    <div className="space-y-4">
      {editing === "new" ? (
        <ItemForm onDone={() => setEditing(null)} />
      ) : (
        <button className="btn-primary" onClick={() => setEditing("new")}>물품 추가</button>
      )}
      {data.length === 0 ? (
        <Empty>아직 물품이 없어요. 우산, 보조배터리처럼 빌려줄 물건을 추가해 주세요.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {data.map((item) =>
            editing === item.id ? (
              <li key={item.id} className="py-4">
                <ItemForm initial={item} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={item.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="font-semibold">{item.name}</span>
                {!item.visible && <span className="rounded bg-neutral-100 px-1.5 text-xs">숨김</span>}
                <span className="text-neutral-500">
                  전체 {item.stock}개 · 지금 {availableCount(item, now)}개 가능 · {item.loanDays ? `${item.loanDays}일 대여` : "당일 반납"}
                </span>
                <button className="btn-outline ml-auto" onClick={() => setEditing(item.id)}>수정</button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

function ItemForm({ initial, onDone }: { initial?: Item; onDone: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [stock, setStock] = useState(String(initial?.stock ?? 1));
  const [loanDays, setLoanDays] = useState(String(initial?.loanDays ?? 0));
  const [visible, setVisible] = useState(initial?.visible ?? true);
  const [image, setImage] = useState(initial?.image ? [initial.image] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { name, description, stock: Number(stock), loanDays: Number(loanDays), visible, image: image[0] ?? null };
      if (initial) await updateContent("items", initial.id, data);
      else await createContent("items", data);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial) return;
    const inUse = Object.keys(initial.holds ?? {}).length;
    if (!confirm(inUse ? `대여 중이거나 대기 중인 기록이 있어요. 그래도 지울까요? (숨기기를 권해요)` : `${initial.name}을(를) 지울까요?`)) return;
    setBusy(true);
    try {
      await deleteContent("items", initial.id);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-lg border border-neutral-300 p-4">
      <label className="block">
        <span className="block text-sm font-semibold">물품 이름</span>
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="예: 장우산" />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">설명 (선택)</span>
        <textarea className="input mt-1 min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
      </label>
      <div className="flex gap-4">
        <label className="block">
          <span className="block text-sm font-semibold">전체 수량</span>
          <input className="input mt-1 w-28" type="number" min={0} max={999} value={stock} onChange={(e) => setStock(e.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">대여 기간(일)</span>
          <input className="input mt-1 w-28" type="number" min={0} max={30} value={loanDays} onChange={(e) => setLoanDays(e.target.value)} required />
          <span className="text-xs text-neutral-500">0이면 당일 반납</span>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        학생 화면에 보이기
      </label>
      <FileUpload collection="items" value={image} onChange={setImage} max={1} accept="image/*" label="사진 (선택)" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>{initial ? "저장" : "추가"}</button>
        <button type="button" className="btn-outline" onClick={onDone} disabled={busy}>취소</button>
        {initial && (
          <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>삭제</button>
        )}
      </div>
    </form>
  );
}
