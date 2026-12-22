"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Loading, PageHeader } from "@/components/PageHeader";
import { RichText } from "@/components/RichText";
import { useAuth } from "@/lib/auth/AuthProvider";
import { deadlineOf, EVENT_KIND_LABEL, regState, type CalEvent, type Registration } from "@/lib/events";
import { useCollection } from "@/lib/hooks/firestore";
import { useNow } from "@/lib/hooks/now";
import { addDays, dateLabel, kstParts, weekdayOf } from "@/lib/welfare";
import { registerEvent, unregisterEvent } from "@/lib/welfare-api";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function monthRange(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { first, last };
}

function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export default function CalendarPage() {
  const now = useNow();
  if (!now) return <Loading />;
  return <Calendar today={kstParts(now).date} />;
}

function Calendar({ today }: { today: string }) {
  const { user, can } = useAuth();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<"all" | "event" | "academic">("all");
  const { first, last } = monthRange(ym);
  // 이 달에 끝나거나 그 뒤에 끝나는 일정을 받아 와서 이 달에 걸친 것만 쓴다.
  const { data, error } = useCollection<CalEvent>("events", [where("endDate", ">=", first)], first);
  const events = (data ?? [])
    .filter((e) => e.startDate <= last && (kindFilter === "all" || e.kind === kindFilter))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title));
  const sel = data?.find((e) => e.id === selected) ?? null;

  const startPad = weekdayOf(first);
  const days: (string | null)[] = Array.from({ length: startPad }, () => null);
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  const [y, m] = ym.split("-").map(Number);

  return (
    <div>
      <PageHeader title="학사일정·행사" desc="일정을 누르면 자세한 내용을 보고, 행사는 바로 신청할 수 있어요." />
      {can("event") && (
        <div className="mb-6">
          <Link href="/calendar/manage" className="btn-primary">일정·행사 관리</Link>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn-outline" onClick={() => setYm(shiftMonth(ym, -1))} aria-label="이전 달">←</button>
        <span className="w-28 text-center text-lg font-bold">{y}년 {m}월</span>
        <button className="btn-outline" onClick={() => setYm(shiftMonth(ym, 1))} aria-label="다음 달">→</button>
        {ym !== today.slice(0, 7) && <button className="text-sm underline" onClick={() => setYm(today.slice(0, 7))}>이번 달</button>}
        <div className="ml-auto flex gap-1 text-sm">
          {(["all", "event", "academic"] as const).map((k) => (
            <button key={k} className={`rounded px-2 py-1 ${kindFilter === k ? "bg-black text-white" : "text-neutral-600"}`} onClick={() => setKindFilter(k)}>
              {k === "all" ? "전체" : EVENT_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-7 border-l border-t border-neutral-200 text-sm">
        {WEEK.map((w, i) => (
          <div key={w} className={`border-b border-r border-neutral-200 py-1 text-center text-xs font-semibold ${i === 0 ? "text-red-600" : ""}`}>{w}</div>
        ))}
        {days.map((d, i) => {
          const dayEvents = d ? events.filter((e) => e.startDate <= d && d <= e.endDate) : [];
          return (
            <div key={i} className={`min-h-16 border-b border-r border-neutral-200 p-1 sm:min-h-24 ${d ? "" : "bg-neutral-50"}`}>
              {d && (
                <>
                  <span className={`inline-block rounded-full px-1.5 text-xs ${d === today ? "bg-black font-bold text-white" : weekdayOf(d) === 0 ? "text-red-600" : "text-neutral-500"}`}>
                    {Number(d.slice(8))}
                  </span>
                  <ul className="mt-0.5 space-y-0.5">
                    {dayEvents.slice(0, 3).map((e) => (
                      <li key={e.id}>
                        <button
                          onClick={() => setSelected(e.id)}
                          className={`block w-full truncate rounded px-1 text-left text-[11px] leading-5 ${
                            e.kind === "event" ? "bg-black text-white" : "bg-neutral-200 text-neutral-800"
                          } ${selected === e.id ? "ring-2 ring-offset-1 ring-black" : ""}`}
                        >
                          {e.title}
                        </button>
                      </li>
                    ))}
                    {dayEvents.length > 3 && <li className="px-1 text-[11px] text-neutral-500">+{dayEvents.length - 3}</li>}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex gap-4 text-xs text-neutral-500">
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-black align-middle" />행사</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-neutral-300 align-middle" />학사일정</span>
      </p>

      {sel && <EventDetail key={sel.id} ev={sel} today={today} uid={user?.uid ?? null} onClose={() => setSelected(null)} />}

      <section className="mt-8">
        <h2 className="mb-2 font-semibold">{m}월 일정</h2>
        {!data ? (
          <Loading />
        ) : events.length === 0 ? (
          <p className="text-sm text-neutral-500">이 달에는 일정이 없어요.</p>
        ) : (
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {events.map((e) => {
              const st = regState(e, today);
              return (
                <li key={e.id}>
                  <button onClick={() => setSelected(e.id)} className="flex w-full items-center gap-3 px-1 py-3 text-left text-sm hover:bg-neutral-50">
                    <span className="w-28 shrink-0 text-neutral-500">
                      {dateLabel(e.startDate)}{e.endDate !== e.startDate ? ` ~` : ""}
                    </span>
                    <span className={`shrink-0 rounded px-1.5 text-[11px] ${e.kind === "event" ? "bg-black text-white" : "bg-neutral-200"}`}>
                      {EVENT_KIND_LABEL[e.kind]}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
                    {st === "open" && <span className="shrink-0 text-xs font-semibold">신청 중</span>}
                    {st === "full" && <span className="shrink-0 text-xs text-neutral-400">마감</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function EventDetail({ ev, today, uid, onClose }: { ev: CalEvent; today: string; uid: string | null; onClose: () => void }) {
  const st = regState(ev, today);
  return (
    <article className="mt-6 rounded-lg border-2 border-black p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className={`rounded px-1.5 text-[11px] ${ev.kind === "event" ? "bg-black text-white" : "bg-neutral-200"}`}>{EVENT_KIND_LABEL[ev.kind]}</span>
          <h2 className="mt-1 text-xl font-bold">{ev.title}</h2>
        </div>
        <button onClick={onClose} className="text-sm text-neutral-500" aria-label="닫기">닫기 ✕</button>
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex gap-3"><dt className="w-12 shrink-0 text-neutral-500">날짜</dt><dd>{dateLabel(ev.startDate)}{ev.endDate !== ev.startDate && ` ~ ${dateLabel(ev.endDate)}`}{ev.time && ` · ${ev.time}`}</dd></div>
        {ev.place && <div className="flex gap-3"><dt className="w-12 shrink-0 text-neutral-500">장소</dt><dd>{ev.place}</dd></div>}
        {st !== "none" && (
          <div className="flex gap-3">
            <dt className="w-12 shrink-0 text-neutral-500">신청</dt>
            <dd>
              {ev.registered ?? 0}명{ev.capacity ? ` / 정원 ${ev.capacity}명` : ""} · {dateLabel(deadlineOf(ev))}까지
            </dd>
          </div>
        )}
      </dl>
      {ev.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={ev.image.url} alt="" className="mt-4 max-h-96 w-full rounded object-contain bg-neutral-50" />
      )}
      {ev.description && <RichText text={ev.description} className="mt-4 text-sm" />}
      {st !== "none" && (
        <div className="mt-5 border-t border-neutral-200 pt-5">
          {uid ? <RegisterBox ev={ev} uid={uid} state={st} /> : (
            <Link href="/login?next=/calendar" className="btn-primary">로그인하고 신청</Link>
          )}
        </div>
      )}
    </article>
  );
}

function RegisterBox({ ev, uid, state }: { ev: CalEvent; uid: string; state: ReturnType<typeof regState> }) {
  const { profile } = useAuth();
  const { data } = useCollection<Registration>("registrations", [where("uid", "==", uid)], uid);
  const mine = data?.find((r) => r.eventId === ev.id);
  const [answers, setAnswers] = useState<string[]>(() => ev.questions.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!data) return <p className="text-sm text-neutral-500">불러오는 중…</p>;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await registerEvent(ev.id, answers);
      setMsg({ ok: true, text: "신청됐어요." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!confirm(`${ev.title} 신청을 취소할까요?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await unregisterEvent(ev.id);
      setMsg({ ok: true, text: "신청을 취소했어요." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  if (mine) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold">신청 완료</span>
        <span className="text-neutral-500">{profile?.name} · {profile?.studentId}</span>
        {state !== "closed" && <button className="btn-outline ml-auto" onClick={cancel} disabled={busy}>신청 취소</button>}
        {msg && <p className={`w-full ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      </div>
    );
  }
  if (state === "closed") return <p className="text-sm text-neutral-500">신청 기간이 끝났어요.</p>;
  if (state === "full") return <p className="text-sm text-neutral-500">정원이 다 찼어요.</p>;

  return (
    <form onSubmit={submit} className="max-w-xl space-y-3">
      <p className="text-sm text-neutral-600">
        {profile?.name} · {profile?.studentId} · {profile?.department} 이름으로 신청돼요.
      </p>
      {ev.questions.map((q, i) => (
        <label key={i} className="block">
          <span className="block text-sm font-semibold">{q}</span>
          <input
            className="input mt-1"
            value={answers[i]}
            onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
            required
            maxLength={500}
          />
        </label>
      ))}
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      <button type="submit" className="btn-primary" disabled={busy || !profile}>{busy ? "신청 중…" : "신청하기"}</button>
    </form>
  );
}
