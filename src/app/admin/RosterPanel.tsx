"use client";

import { collection, getCountFromServer } from "firebase/firestore";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth/AuthProvider";
import { clientDb } from "@/lib/firebase/client";
import { parseRosterFile, type ParsedRoster } from "@/lib/roster-parse";

interface UploadResult {
  count: number;
  skipped: number;
  removed: number;
  matched: number;
}

export function RosterPanel() {
  const [total, setTotal] = useState<number | null>(null);
  const [parsed, setParsed] = useState<ParsedRoster | null>(null);
  const [fileName, setFileName] = useState("");
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);

  const [countKey, setCountKey] = useState(0);
  const refreshCount = () => setCountKey((k) => k + 1);

  useEffect(() => {
    let alive = true;
    getCountFromServer(collection(clientDb(), "roster"))
      .then((snap) => alive && setTotal(snap.data().count))
      .catch(() => alive && setTotal(null));
    return () => {
      alive = false;
    };
  }, [countKey]);

  async function onFile(file: File | undefined) {
    setError(null);
    setResult(null);
    setParsed(null);
    if (!file) return;
    setFileName(file.name);
    try {
      const p = await parseRosterFile(file);
      if (!p.rows.length) throw new Error("학번·이름을 읽을 수 있는 줄이 없어요.");
      setParsed(p);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function upload() {
    if (!parsed) return;
    if (replace && !confirm("파일에 없는 학번은 명단에서 지워요. 계속할까요?")) return;
    setBusy(true);
    setError(null);
    try {
      const r = await apiFetch<UploadResult>("/api/admin/roster", {
        method: "POST",
        body: JSON.stringify({ rows: parsed.rows, replace }),
      });
      setResult(r);
      setParsed(null);
      setFileName("");
      refreshCount();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div className="rounded-lg bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-700">
        <p>
          현재 명단: <b>{total === null ? "-" : `${total.toLocaleString()}명`}</b>
        </p>
        <p className="mt-2">
          엑셀(.xlsx)이나 CSV 파일에 <b>학번</b>, <b>이름</b> 열만 있으면 돼요. 올리면 명단에 있는 학생은 로그인하자마자
          &quot;확인됨&quot;이 되고, 이미 가입한 미확인 학생도 바로 확인돼요. 명단은 최고관리자만 볼 수 있어요.
        </p>
      </div>

      <label className="block">
        <span className="block text-sm font-semibold">명단 파일</span>
        <input
          type="file"
          accept=".xlsx,.csv"
          className="mt-2 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-black file:bg-white file:px-3 file:py-2 file:text-sm file:font-semibold"
          onChange={(e) => onFile(e.target.files?.[0])}
          key={fileName || "empty"}
        />
      </label>

      {parsed && (
        <div className="space-y-4 rounded-lg border border-neutral-200 p-4">
          <p className="text-sm">
            <b>{parsed.rows.length.toLocaleString()}명</b>을 읽었어요
            {parsed.skipped > 0 && <span className="text-neutral-500"> (빈 줄·형식이 안 맞는 줄 {parsed.skipped}개 건너뜀)</span>}.
            <br />
            <span className="text-neutral-500">
              학번 열: {parsed.columns.studentId} · 이름 열: {parsed.columns.name}
            </span>
          </p>
          <table className="w-full text-left text-sm">
            <thead className="text-neutral-500">
              <tr>
                <th className="py-1 font-normal">학번</th>
                <th className="py-1 font-normal">이름</th>
              </tr>
            </thead>
            <tbody>
              {parsed.rows.slice(0, 5).map((r) => (
                <tr key={r.studentId} className="border-t border-neutral-100">
                  <td className="py-1">{r.studentId}</td>
                  <td className="py-1">{r.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {parsed.rows.length > 5 && <p className="text-xs text-neutral-500">…외 {parsed.rows.length - 5}명</p>}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            <span>
              기존 명단을 이 파일로 <b>바꾸기</b> (파일에 없는 학번은 명단에서 지워요. 체크하지 않으면 추가·갱신만 해요.)
            </span>
          </label>
          <button type="button" onClick={upload} disabled={busy} className="btn-primary w-full">
            {busy ? "올리는 중…" : `${parsed.rows.length.toLocaleString()}명 명단 올리기`}
          </button>
        </div>
      )}

      {result && (
        <p className="rounded-lg border border-black p-4 text-sm">
          명단 {result.count.toLocaleString()}명을 저장했어요. 이미 가입한 학생 중 {result.matched}명이 새로 확인됐어요.
          {result.removed > 0 && ` 명단에서 ${result.removed}명을 지웠어요.`}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
