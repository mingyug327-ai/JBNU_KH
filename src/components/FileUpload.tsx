"use client";

import { upload } from "@vercel/blob/client";
import { useState } from "react";
import { clientAuth } from "@/lib/firebase/client";
import type { ContentCollection, FileRef } from "@/lib/content";

function safeName(name: string): string {
  const cleaned = name.normalize("NFC").replace(/[\\/?#%*:|"<>\s]+/g, "_");
  return cleaned.slice(-100) || "file";
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

/** 파일을 Vercel Blob에 올리고 목록으로 관리한다. */
export function FileUpload({
  collection,
  value,
  onChange,
  max = 10,
  accept,
  label = "첨부파일",
}: {
  collection: ContentCollection;
  value: FileRef[];
  onChange: (files: FileRef[]) => void;
  max?: number;
  accept?: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    const picked = Array.from(list).slice(0, Math.max(0, max - value.length));
    if (!picked.length) {
      setError(`${max}개까지 올릴 수 있어요.`);
      return;
    }
    setBusy(true);
    try {
      const token = await clientAuth().currentUser?.getIdToken();
      const done: FileRef[] = [];
      for (const f of picked) {
        if (f.size > 20 * 1024 * 1024) throw new Error(`${f.name}: 20MB 이하 파일만 올릴 수 있어요.`);
        const r = await upload(`${collection}/${safeName(f.name)}`, f, {
          access: "public",
          handleUploadUrl: "/api/upload",
          clientPayload: collection,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          contentType: f.type || undefined,
        });
        done.push({ name: f.name, url: r.url, size: f.size, contentType: f.type });
      }
      onChange([...value, ...done]);
    } catch (e) {
      setError((e as Error).message || "파일을 올리지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="block text-sm font-semibold">{label}</span>
      {value.length > 0 && (
        <ul className="mt-2 space-y-1">
          {value.map((f, i) => (
            <li key={f.url} className="flex items-center justify-between gap-2 rounded border border-neutral-200 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">
                {f.name} <span className="text-neutral-400">{formatBytes(f.size)}</span>
              </span>
              <button type="button" className="shrink-0 text-xs text-red-600" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                빼기
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.length < max && (
        <label className={`btn-outline mt-2 cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? "올리는 중…" : "파일 선택"}
          <input type="file" multiple={max > 1} accept={accept} className="hidden" onChange={(e) => add(e.target.files)} disabled={busy} />
        </label>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
