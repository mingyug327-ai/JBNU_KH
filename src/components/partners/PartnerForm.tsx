"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import { PARTNER_KIND_LABEL, type FileRef, type Partner, type PartnerKind } from "@/lib/content";

export function PartnerForm({ initial, defaultKind = "partner" }: { initial?: Partner; defaultKind?: PartnerKind }) {
  const router = useRouter();
  const [kind, setKind] = useState<PartnerKind>(initial?.kind ?? defaultKind);
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [image, setImage] = useState<FileRef[]>(initial?.image ? [initial.image] : []);
  const [link, setLink] = useState(initial?.link ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPartner = kind === "partner";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { kind, name, category, content, image: image[0] ?? null, link, location, startDate, endDate };
      if (initial) {
        await updateContent("partners", initial.id, data);
        router.push(`/partners/${initial.id}`);
      } else {
        const { id } = await createContent("partners", data);
        router.push(`/partners/${id}`);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial || !confirm("이 게시물을 지울까요?")) return;
    setBusy(true);
    try {
      await deleteContent("partners", initial.id);
      router.push("/partners");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5">
      <fieldset className="flex gap-4 text-sm">
        {(Object.keys(PARTNER_KIND_LABEL) as PartnerKind[]).map((k) => (
          <label key={k} className="flex items-center gap-1.5">
            <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
            {PARTNER_KIND_LABEL[k]}
          </label>
        ))}
      </fieldset>
      <label className="block">
        <span className="block text-sm font-semibold">{isPartner ? "업체 이름" : "제목"}</span>
        <input className="input mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">분류</span>
        <input
          className="input mt-1"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          maxLength={30}
          placeholder={isPartner ? "예: 음식점, 카페, 미용" : "예: 채용, 공모전, 대외활동"}
        />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">{isPartner ? "혜택" : "내용"}</span>
        <textarea
          className="input mt-1 min-h-40"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
          maxLength={5000}
          placeholder={isPartner ? "예: 학생증 제시 시 전 메뉴 10% 할인" : ""}
        />
      </label>
      <FileUpload collection="partners" value={image} onChange={setImage} max={1} accept="image/*" label={isPartner ? "대표 사진" : "홍보 이미지"} />
      {isPartner && (
        <label className="block">
          <span className="block text-sm font-semibold">위치</span>
          <input className="input mt-1" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={200} placeholder="예: 전북대 구정문 앞 ○○빌딩 1층" />
        </label>
      )}
      <label className="block">
        <span className="block text-sm font-semibold">링크</span>
        <input className="input mt-1" value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} placeholder={isPartner ? "지도·인스타 주소" : "지원·안내 페이지 주소"} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-sm font-semibold">게시 시작일</span>
          <input type="date" className="input mt-1" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">게시 종료일</span>
          <input type="date" className="input mt-1" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <p className="col-span-2 -mt-1 text-xs text-neutral-500">비워 두면 바로 게시하고 계속 보여요. 종료일이 지나면 자동으로 숨겨져요.</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {initial ? "수정 저장" : "등록"}
        </button>
        <button type="button" className="btn-outline" onClick={() => router.back()} disabled={busy}>
          취소
        </button>
        {initial && (
          <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>
            삭제
          </button>
        )}
      </div>
    </form>
  );
}
