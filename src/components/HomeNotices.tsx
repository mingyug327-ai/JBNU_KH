"use client";

import { limit, orderBy } from "firebase/firestore";
import Link from "next/link";
import { SectionTitle } from "@/components/SectionTitle";
import { formatDate, type Notice } from "@/lib/content";
import { useCollection } from "@/lib/hooks/firestore";

/** 메인 화면: 중요 공지 먼저, 그다음 최근 공지 (최대 5개) */
export function HomeNotices() {
  const { data } = useCollection<Notice>("notices", [orderBy("createdAt", "desc"), limit(30)], "home");
  const list = data ? [...data].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, 5) : null;

  return (
    <section className="mx-auto max-w-5xl px-4 pt-10">
      <div className="flex items-end justify-between">
        <SectionTitle>공지</SectionTitle>
        <Link href="/notices" className="text-sm text-neutral-500">
          전체 보기
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200">
        {!list ? (
          <li className="py-4 text-sm text-neutral-400">불러오는 중…</li>
        ) : list.length === 0 ? (
          <li className="py-4 text-sm text-neutral-400">아직 공지가 없어요.</li>
        ) : (
          list.map((n) => (
            <li key={n.id}>
              <Link href={`/notices/${n.id}`} className="flex items-center gap-3 py-3">
                {n.pinned && <span className="shrink-0 rounded bg-black px-1.5 py-0.5 text-[11px] font-bold text-white">중요</span>}
                <span className={`min-w-0 flex-1 truncate text-[15px] ${n.pinned ? "font-semibold" : ""}`}>{n.title}</span>
                <span className="shrink-0 text-xs text-neutral-500">{formatDate(n.createdAt)}</span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
