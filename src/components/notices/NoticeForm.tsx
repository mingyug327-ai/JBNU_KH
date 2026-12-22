"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import type { FileRef, Notice } from "@/lib/content";

export function NoticeForm({ initial }: { initial?: Notice }) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [attachments, setAttachments] = useState<FileRef[]>(initial?.attachments ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { title, body, pinned, attachments };
      if (initial) {
        await updateContent("notices", initial.id, data);
        router.push(`/notices/${initial.id}`);
      } else {
        const { id } = await createContent("notices", data);
        router.push(`/notices/${id}`);
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial || !confirm("이 공지를 지울까요?")) return;
    setBusy(true);
    try {
      await deleteContent("notices", initial.id);
      router.push("/notices");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5">
      <label className="block">
        <span className="block text-sm font-semibold">제목</span>
        <input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">본문</span>
        <textarea className="input mt-1 min-h-64" value={body} onChange={(e) => setBody(e.target.value)} required maxLength={20000} />
        <span className="text-xs text-neutral-500">줄바꿈은 그대로 보이고, 주소(https://…)는 자동으로 링크가 돼요.</span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
        중요 공지 (목록 맨 위에 고정하고 메인 화면에도 보여요)
      </label>
      <FileUpload collection="notices" value={attachments} onChange={setAttachments} />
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
