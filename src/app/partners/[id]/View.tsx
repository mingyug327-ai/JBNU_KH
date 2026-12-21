"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Empty, Loading } from "@/components/PageHeader";
import { RichText } from "@/components/RichText";
import { useAuth } from "@/lib/auth/AuthProvider";
import { isLive, PARTNER_KIND_LABEL, type Partner } from "@/lib/content";
import { useDocument } from "@/lib/hooks/firestore";

export function PartnerDetail() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data: p } = useDocument<Partner>("partners", id);

  if (p === undefined) return <Loading />;
  if (p === null || (!isLive(p) && !can("external"))) {
    return <div className="py-10"><Empty>게시가 끝났거나 없는 게시물이에요.</Empty></div>;
  }

  return (
    <article className="mx-auto max-w-2xl py-10">
      <Link href="/partners" className="text-sm text-neutral-500">
        ← 제휴·홍보
      </Link>
      <p className="mt-4 text-xs text-neutral-500">
        {PARTNER_KIND_LABEL[p.kind]}
        {p.category && ` · ${p.category}`}
      </p>
      <h1 className="mt-1 text-2xl font-bold">{p.name}</h1>
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image.url} alt="" className="mt-6 w-full rounded-lg border border-neutral-200" />
      )}
      <RichText text={p.content} className="mt-6 text-[15px]" />
      <dl className="mt-6 space-y-2 text-sm">
        {p.location && (
          <div className="flex gap-3">
            <dt className="w-16 shrink-0 text-neutral-500">위치</dt>
            <dd>{p.location}</dd>
          </div>
        )}
        {(p.startDate || p.endDate) && (
          <div className="flex gap-3">
            <dt className="w-16 shrink-0 text-neutral-500">기간</dt>
            <dd>
              {p.startDate.replace(/-/g, ".")} ~ {p.endDate.replace(/-/g, ".")}
            </dd>
          </div>
        )}
      </dl>
      {p.link && (
        <a href={p.link} target="_blank" rel="noopener noreferrer" className="btn-primary mt-6">
          {p.kind === "partner" ? "지도·안내 보기" : "자세히 보기"}
        </a>
      )}
      {can("external") && (
        <div className="mt-8 border-t border-neutral-200 pt-6">
          <Link href={`/partners/${p.id}/edit`} className="btn-outline">
            수정
          </Link>
        </div>
      )}
    </article>
  );
}
