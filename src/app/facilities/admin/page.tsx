"use client";

import { orderBy } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import { useCollection } from "@/lib/hooks/firestore";
import { hhmm, type Facility } from "@/lib/welfare";

export default function FacilitiesAdminPage() {
  return (
    <RequireLogin perm="welfare">
      <PageHeader title="시설 관리" desc="예약받을 시설과 시간을 정해요." />
      <div className="mb-4">
        <Link href="/facilities" className="text-sm text-neutral-500 underline">← 시설예약으로</Link>
      </div>
      <FacilityList />
    </RequireLogin>
  );
}

function FacilityList() {
  const { data } = useCollection<Facility>("facilities", [orderBy("createdAt", "asc")], "all");
  const [editing, setEditing] = useState<string | null>(null);
  if (!data) return <Loading />;
  return (
    <div className="space-y-4">
      {editing === "new" ? (
        <FacilityForm onDone={() => setEditing(null)} />
      ) : (
        <button className="btn-primary" onClick={() => setEditing("new")}>시설 추가</button>
      )}
      {data.length === 0 ? (
        <Empty>아직 시설이 없어요. 세미나실, 학생회실 회의 공간처럼 예약받을 곳을 추가해 주세요.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {data.map((f) =>
            editing === f.id ? (
              <li key={f.id} className="py-4">
                <FacilityForm initial={f} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={f.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="font-semibold">{f.name}</span>
                {!f.visible && <span className="rounded bg-neutral-100 px-1.5 text-xs">숨김</span>}
                <span className="text-neutral-500">
                  {hhmm(f.openMin)}~{hhmm(f.closeMin)} · 최대 {f.maxMin / 60}시간{f.weekdaysOnly ? " · 평일만" : ""}
                </span>
                <button className="btn-outline ml-auto" onClick={() => setEditing(f.id)}>수정</button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

function FacilityForm({ initial, onDone }: { initial?: Facility; onDone: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [open, setOpen] = useState(hhmm(initial?.openMin ?? 9 * 60));
  const [close, setClose] = useState(hhmm(initial?.closeMin ?? 18 * 60));
  const [maxHours, setMaxHours] = useState(String((initial?.maxMin ?? 120) / 60));
  const [weekdaysOnly, setWeekdaysOnly] = useState(initial?.weekdaysOnly ?? true);
  const [visible, setVisible] = useState(initial?.visible ?? true);
  const [image, setImage] = useState(initial?.image ? [initial.image] : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = {
        name,
        location,
        description,
        openMin: toMin(open),
        closeMin: toMin(close),
        maxMin: Math.round(Number(maxHours) * 60),
        weekdaysOnly,
        visible,
        image: image[0] ?? null,
      };
      if (initial) await updateContent("facilities", initial.id, data);
      else await createContent("facilities", data);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial || !confirm(`${initial.name}을(를) 지울까요? 이 시설의 예약 현황도 함께 지워져요. (숨기기를 권해요)`)) return;
    setBusy(true);
    try {
      await deleteContent("facilities", initial.id);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-lg border border-neutral-300 p-4">
      <label className="block">
        <span className="block text-sm font-semibold">시설 이름</span>
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="예: 세미나실" />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">위치 (선택)</span>
        <input className="input mt-1" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} placeholder="예: 경상대학 1호관 2층" />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">안내 (선택)</span>
        <textarea className="input mt-1 min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} placeholder="수용 인원, 이용 수칙 등" />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="block">
          <span className="block text-sm font-semibold">시작</span>
          <input className="input mt-1 w-32" type="time" step={1800} value={open} onChange={(e) => setOpen(e.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">끝</span>
          <input className="input mt-1 w-32" type="time" step={1800} value={close} onChange={(e) => setClose(e.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">한 번에 최대</span>
          <select className="input mt-1 w-32" value={maxHours} onChange={(e) => setMaxHours(e.target.value)}>
            {[0.5, 1, 1.5, 2, 3, 4, 6, 8, 12].map((h) => (
              <option key={h} value={h}>{h}시간</option>
            ))}
          </select>
        </label>
      </div>
      <span className="block text-xs text-neutral-500">시간은 30분 단위로 넣어 주세요.</span>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={weekdaysOnly} onChange={(e) => setWeekdaysOnly(e.target.checked)} />
        평일만 예약받기
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        학생 화면에 보이기
      </label>
      <FileUpload collection="facilities" value={image} onChange={setImage} max={1} accept="image/*" label="사진 (선택)" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>{initial ? "저장" : "추가"}</button>
        <button type="button" className="btn-outline" onClick={onDone} disabled={busy}>취소</button>
        {initial && <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>삭제</button>}
      </div>
    </form>
  );
}
