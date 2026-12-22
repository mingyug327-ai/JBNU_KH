"use client";

import { limit, orderBy, where } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FileUpload } from "@/components/FileUpload";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import { createContent, deleteContent, updateContent } from "@/lib/api";
import { todayKST } from "@/lib/content";
import { deadlineOf, EVENT_KIND_LABEL, type CalEvent, type EventKind, type Registration } from "@/lib/events";
import { useCollection } from "@/lib/hooks/firestore";
import { dateLabel, timeLabel } from "@/lib/welfare";
import { unregisterEvent } from "@/lib/welfare-api";

export default function CalendarManagePage() {
  return (
    <RequireLogin perm="event">
      <PageHeader title="일정·행사 관리" desc="학사일정과 행사를 올리고, 행사 신청 명단을 확인해요." />
      <div className="mb-4">
        <Link href="/calendar" className="text-sm text-neutral-500 underline">← 달력으로</Link>
      </div>
      <EventList />
    </RequireLogin>
  );
}

function EventList() {
  const { data } = useCollection<CalEvent>("events", [orderBy("startDate", "desc"), limit(200)], "recent");
  const [editing, setEditing] = useState<string | null>(null);
  const [roster, setRoster] = useState<string | null>(null);
  if (!data) return <Loading />;

  return (
    <div className="space-y-4">
      {editing === "new" ? (
        <EventForm onDone={() => setEditing(null)} />
      ) : (
        <button className="btn-primary" onClick={() => setEditing("new")}>일정·행사 추가</button>
      )}
      {data.length === 0 ? (
        <Empty>아직 일정이 없어요.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {data.map((e) => (
            <li key={e.id} className="py-3">
              {editing === e.id ? (
                <EventForm initial={e} onDone={() => setEditing(null)} />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="w-28 shrink-0 text-neutral-500">{dateLabel(e.startDate)}{e.endDate !== e.startDate && " ~"}</span>
                  <span className={`rounded px-1.5 text-[11px] ${e.kind === "event" ? "bg-black text-white" : "bg-neutral-200"}`}>{EVENT_KIND_LABEL[e.kind]}</span>
                  <span className="font-semibold">{e.title}</span>
                  {e.regEnabled && (
                    <button className="text-xs underline" onClick={() => setRoster(roster === e.id ? null : e.id)}>
                      신청 {e.registered ?? 0}명{e.capacity ? `/${e.capacity}` : ""} {roster === e.id ? "닫기" : "명단 보기"}
                    </button>
                  )}
                  <button className="btn-outline ml-auto" onClick={() => setEditing(e.id)}>수정</button>
                </div>
              )}
              {roster === e.id && <Roster ev={e} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function Roster({ ev }: { ev: CalEvent }) {
  const { data } = useCollection<Registration>("registrations", [where("eventId", "==", ev.id)], ev.id);
  const [busy, setBusy] = useState(false);
  if (!data) return <Loading />;
  const list = [...data].sort((a, b) => a.createdAt - b.createdAt);

  function download() {
    const head = ["번호", "이름", "학번", "학과", ...ev.questions, "신청 시각"];
    const rows = list.map((r, i) => [String(i + 1), r.name, r.studentId, r.department, ...r.answers, timeLabel(r.createdAt)]);
    const csv = [head, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    // 엑셀에서 한글이 안 깨지도록 BOM을 붙인다.
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${ev.title}_신청명단_${todayKST()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function remove(r: Registration) {
    if (!confirm(`${r.name}(${r.studentId}) 신청을 취소할까요?`)) return;
    setBusy(true);
    try {
      await unregisterEvent(ev.id, r.uid);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-lg bg-neutral-50 p-3 text-sm">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-semibold">신청 명단 {list.length}명</span>
        <span className="text-xs text-neutral-500">마감 {dateLabel(deadlineOf(ev))}</span>
        {list.length > 0 && <button className="btn-outline ml-auto" onClick={download}>엑셀(CSV) 내려받기</button>}
      </div>
      {list.length === 0 ? (
        <p className="text-neutral-500">아직 신청한 사람이 없어요.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <thead className="text-xs text-neutral-500">
              <tr>
                <th className="py-1 pr-3">#</th><th className="pr-3">이름</th><th className="pr-3">학번</th><th className="pr-3">학과</th>
                {ev.questions.map((q) => <th key={q} className="pr-3">{q}</th>)}
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={r.id} className="border-t border-neutral-200">
                  <td className="py-1.5 pr-3">{i + 1}</td><td className="pr-3">{r.name}</td><td className="pr-3">{r.studentId}</td><td className="pr-3">{r.department}</td>
                  {r.answers.map((a, j) => <td key={j} className="pr-3">{a}</td>)}
                  <td><button className="text-xs text-red-600" disabled={busy} onClick={() => remove(r)}>취소</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EventForm({ initial, onDone }: { initial?: CalEvent; onDone: () => void }) {
  const [kind, setKind] = useState<EventKind>(initial?.kind ?? "event");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayKST());
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [image, setImage] = useState(initial?.image ? [initial.image] : []);
  const [regEnabled, setRegEnabled] = useState(initial?.regEnabled ?? false);
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 0));
  const [regDeadline, setRegDeadline] = useState(initial?.regDeadline ?? "");
  const [questions, setQuestions] = useState<string[]>(initial?.questions ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasRegs = (initial?.registered ?? 0) > 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = {
        kind,
        title,
        startDate,
        endDate: endDate || startDate,
        time,
        place,
        description,
        image: image[0] ?? null,
        regEnabled,
        capacity: Number(capacity) || 0,
        regDeadline,
        questions: questions.map((q) => q.trim()).filter(Boolean),
      };
      if (initial) await updateContent("events", initial.id, data);
      else await createContent("events", data);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!initial) return;
    if (!confirm(hasRegs ? `신청한 ${initial.registered}명의 명단도 함께 지워져요. 지울까요?` : `${initial.title}을(를) 지울까요?`)) return;
    setBusy(true);
    try {
      await deleteContent("events", initial.id);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-lg border-2 border-black p-4">
      <div className="flex gap-2">
        {(["event", "academic"] as const).map((k) => (
          <button type="button" key={k} className={kind === k ? "btn-primary" : "btn-outline"} onClick={() => setKind(k)}>
            {EVENT_KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <label className="block">
        <span className="block text-sm font-semibold">제목</span>
        <input className="input mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80} placeholder={kind === "event" ? "예: 경상대학 축제" : "예: 기말고사"} />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className="block">
          <span className="block text-sm font-semibold">시작일</span>
          <input className="input mt-1 w-44" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">종료일 (하루면 비우기)</span>
          <input className="input mt-1 w-44" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="block text-sm font-semibold">시간 (선택)</span>
          <input className="input mt-1 w-40" value={time} onChange={(e) => setTime(e.target.value)} maxLength={40} placeholder="18:00~21:00" />
        </label>
      </div>
      <label className="block">
        <span className="block text-sm font-semibold">장소 (선택)</span>
        <input className="input mt-1" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={100} />
      </label>
      <label className="block">
        <span className="block text-sm font-semibold">내용 (선택)</span>
        <textarea className="input mt-1 min-h-28" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} />
      </label>
      <FileUpload collection="events" value={image} onChange={setImage} max={1} accept="image/*" label="포스터 (선택)" />

      {kind === "event" && (
        <fieldset className="space-y-3 rounded-lg border border-neutral-300 p-4">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={regEnabled} onChange={(e) => setRegEnabled(e.target.checked)} />
            사이트에서 신청 받기
          </label>
          {regEnabled && (
            <>
              <div className="flex flex-wrap gap-4">
                <label className="block">
                  <span className="block text-sm font-semibold">정원 (0이면 제한 없음)</span>
                  <input className="input mt-1 w-32" type="number" min={0} max={10000} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
                </label>
                <label className="block">
                  <span className="block text-sm font-semibold">신청 마감일 (비우면 시작 전날)</span>
                  <input className="input mt-1 w-44" type="date" value={regDeadline} max={startDate} onChange={(e) => setRegDeadline(e.target.value)} />
                </label>
              </div>
              <div>
                <span className="block text-sm font-semibold">추가 질문 (선택, 최대 5개)</span>
                <p className="text-xs text-neutral-500">이름·학번·학과는 자동으로 들어가요. 예: 연락처, 티셔츠 사이즈, 참석 인원</p>
                <ul className="mt-2 space-y-2">
                  {questions.map((q, i) => (
                    <li key={i} className="flex gap-2">
                      <input className="input" value={q} onChange={(e) => setQuestions(questions.map((x, j) => (j === i ? e.target.value : x)))} maxLength={100} />
                      <button type="button" className="shrink-0 text-xs text-red-600" onClick={() => setQuestions(questions.filter((_, j) => j !== i))}>빼기</button>
                    </li>
                  ))}
                </ul>
                {questions.length < 5 && (
                  <button type="button" className="btn-outline mt-2" onClick={() => setQuestions([...questions, ""])}>질문 추가</button>
                )}
                {hasRegs && <p className="mt-2 text-xs text-amber-700">이미 신청한 사람이 있어요. 질문을 바꾸면 기존 답과 순서가 어긋날 수 있어요.</p>}
              </div>
            </>
          )}
        </fieldset>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>{initial ? "저장" : "추가"}</button>
        <button type="button" className="btn-outline" onClick={onDone} disabled={busy}>취소</button>
        {initial && <button type="button" className="btn ml-auto text-red-600" onClick={remove} disabled={busy}>삭제</button>}
      </div>
    </form>
  );
}
