"use client";

import { limit, orderBy } from "firebase/firestore";
import Link from "next/link";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatDate, type Notice } from "@/lib/content";
import { useCollection } from "@/lib/hooks/firestore";

export default function NoticesPage() {
  const { can } = useAuth();
  const { data, error } = useCollection<Notice>("notices", [orderBy("createdAt", "desc"), limit(200)], "recent");
  const list = data ? [...data].sort((a, b) => Number(b.pinned) - Number(a.pinned)) : null;

  return (
    <div>
      <PageHeader
        title="공지"
        desc="학생회 소식과 중요 공지"
        action={can("promo") ? { href: "/notices/new", label: "공지 쓰기" } : null}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!list ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty>아직 공지가 없어요.</Empty>
      ) : (
        <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
          {list.map((n) => (
            <li key={n.id}>
              <Link href={`/notices/${n.id}`} className="flex items-center gap-3 px-1 py-4 hover:bg-neutral-50">
                {n.pinned && <span className="shrink-0 rounded bg-black px-1.5 py-0.5 text-[11px] font-bold text-white">중요</span>}
                <span className={`min-w-0 flex-1 truncate ${n.pinned ? "font-semibold" : ""}`}>{n.title}</span>
                {n.attachments?.length > 0 && <span className="shrink-0 text-xs text-neutral-400">첨부 {n.attachments.length}</span>}
                <span className="shrink-0 text-xs text-neutral-500">{formatDate(n.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
