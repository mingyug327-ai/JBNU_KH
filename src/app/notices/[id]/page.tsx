"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { formatBytes } from "@/components/FileUpload";
import { Empty, Loading } from "@/components/PageHeader";
import { RichText } from "@/components/RichText";
import { useAuth } from "@/lib/auth/AuthProvider";
import { formatDate, type Notice } from "@/lib/content";
import { useDocument } from "@/lib/hooks/firestore";

export default function NoticeDetail() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data: n } = useDocument<Notice>("notices", id);

  if (n === undefined) return <Loading />;
  if (n === null) return <div className="py-10"><Empty>없는 공지예요.</Empty></div>;

  return (
    <article className="mx-auto max-w-3xl py-10">
      <Link href="/notices" className="text-sm text-neutral-500">
        ← 공지 목록
      </Link>
      <header className="mt-4 border-b border-neutral-200 pb-4">
        <h1 className="text-xl font-bold md:text-2xl">
          {n.pinned && <span className="mr-2 align-middle rounded bg-black px-1.5 py-0.5 text-xs font-bold text-white">중요</span>}
          {n.title}
        </h1>
        <p className="mt-2 text-xs text-neutral-500">
          {n.authorName} · {formatDate(n.createdAt)}
          {n.updatedAt - n.createdAt > 60_000 && ` (수정 ${formatDate(n.updatedAt)})`}
        </p>
      </header>
      <RichText text={n.body} className="py-6 text-[15px]" />
      {n.attachments?.length > 0 && (
        <ul className="space-y-1 border-t border-neutral-200 pt-4">
          {n.attachments.map((f) => (
            <li key={f.url}>
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-sm underline underline-offset-2">
                📎 {f.name}
              </a>{" "}
              <span className="text-xs text-neutral-400">{formatBytes(f.size)}</span>
            </li>
          ))}
        </ul>
      )}
      {can("promo") && (
        <Link href={`/notices/${n.id}/edit`} className="btn-outline mt-8">
          수정
        </Link>
      )}
    </article>
  );
}
