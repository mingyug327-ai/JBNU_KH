"use client";

import { limit, orderBy } from "firebase/firestore";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthProvider";
import { todayKST } from "@/lib/content";
import { useCollection } from "@/lib/hooks/firestore";
import { dateLabel, LOST_STATUS_LABEL, OFFICE_HOURS_TEXT, type LostItem, type LostStatus } from "@/lib/welfare";

export default function LostPage() {
  const { can } = useAuth();
  const staff = can("welfare");
  const { data, error } = useCollection<LostItem>("lost", [orderBy("createdAt", "desc"), limit(300)], "recent");
  const [filter, setFilter] = useState<LostStatus | "all">("keeping");
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const list = data
    ?.filter((l) => filter === "all" || l.status === filter)
    .filter((l) => !q.trim() || `${l.title} ${l.place} ${l.description}`.includes(q.trim()));

  return (
    <div>
      <PageHeader title="분실물" desc="학생회실에 맡겨진 습득물이에요. 내 물건이 있으면 학생증을 들고 학생회실로 와 주세요." />
      <p className="mb-6 rounded-lg border border-neutral-300 p-4 text-sm text-neutral-600">
        물건을 주웠다면 학생회실로 가져와 주세요. 학생회실 운영: {OFFICE_HOURS_TEXT}
      </p>

      {staff && (
        <div className="mb-6">
          {editing === "new" ? (
            <LostForm onDone={() => setEditing(null)} />
          ) : (
            <button className="btn-primary" onClick={() => setEditing("new")}>습득물 등록</button>
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["keeping", "returned", "all"] as const).map((f) => (
          <button key={f} className={filter === f ? "btn-primary" : "btn-outline"} onClick={() => setFilter(f)}>
            {f === "all" ? "전체" : LOST_STATUS_LABEL[f]}
          </button>
        ))}
        <input className="input ml-auto w-48" value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색 (예: 이어폰)" />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {!list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>{q ? "찾는 물건이 없어요." : "등록된 분실물이 없어요."}</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((l) =>
            editing === l.id ? (
              <li key={l.id} className="sm:col-span-2 lg:col-span-3">
                <LostForm initial={l} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={l.id} className={`overflow-hidden rounded-lg border border-neutral-200 ${l.status === "returned" ? "opacity-60" : ""}`}>
                {l.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image.url} alt="" className="aspect-[4/3] w-full bg-neutral-100 object-cover" loading="lazy" />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-neutral-50 text-sm text-neutral-400">사진 없음</div>
                )}
                <div className="p-4 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-semibold">{l.title}</h2>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs ${l.status === "keeping" ? "bg-black text-white" : "bg-neutral-100"}`}>
                      {LOST_STATUS_LABEL[l.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-neutral-600">
                    {dateLabel(l.foundDate)} 습득{l.place ? ` · ${l.place}` : ""}
                  </p>
                  {l.description && <p className="mt-1 whitespace-pre-wrap text-neutral-500">{l.description}</p>}
                  {staff && (
                    <button className="mt-3 text-xs underline" onClick={() => setEditing(l.id)}>수정·찾아감 처리</button>
                  )}
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

function LostForm({ initial, onDone }: { initial?: LostItem; onDone: () => void }) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [foundDate, setFoundDate] = useState(initial?.foundDate ?? todayKST());
  const [description, setDescription] = useState(initial?.description ?? "");
  const [status, setStatus] = useState<LostStatus>(initial?.status ?? "keeping");
  const [image, setImage] = useState(initial?.image ? [initial.image] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { title, place, foundDate, description, status, image: image[0] ?? null };
      if (initial) await updateContent("lost", initial.id, data);
      else await createContent("lost", data);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial || !confirm(`${initial.title}을(를) 지울까요?`)) return;
    setBusy(true);
    try {
      await deleteContent("lost", initial.id);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-lg border-2 border-black p-4">
      <label className="block">
        <span className="block text-sm font-semibold">물건 이름</span>
        <input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={60} placeholder="예: 검정 에어팟 케이스" />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="block">
          <span className="block text-sm font-semibold">습득일</span>
          <input className="input mt-1 w-44" type="date" value={foundDate} onChange={(e) => setFoundDate(e.target.value)} required />
        </label>
        <label className="block flex-1">
          <span className="block text-sm font-semibold">습득 장소 (선택)</span>
          <input className="input mt-1" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={100} placeholder="예: 1호관 101호" />
        </label>
      </div>
      <label className="block">
        <span className="block text-sm font-semibold">설명 (선택)</span>
        <textarea className="input mt-1 min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} placeholder="주인만 알 만한 특징(카드 이름 등)은 적지 말아 주세요." />
      </label>
      <FileUpload collection="lost" value={image} onChange={setImage} max={1} accept="image/*" label="사진 (선택)" />
      {initial && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={status === "returned"} onChange={(e) => setStatus(e.target.checked ? "returned" : "keeping")} />
          주인이 찾아갔어요
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>{initial ? "저장" : "등록"}</button>
        <button type="button" className="btn-outline" onClick={onDone} disabled={busy}>취소</button>
        {initial && <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>삭제</button>}
      </div>
    </form>
  );
}
