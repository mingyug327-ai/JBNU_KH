"use client";

import { limit, orderBy } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth/AuthProvider";
import { isLive, PARTNER_KIND_LABEL, todayKST, type Partner, type PartnerKind } from "@/lib/content";
import { useCollection } from "@/lib/hooks/firestore";

export function PartnersPage() {
  const { can } = useAuth();
  const staff = can("external");
  const [tab, setTab] = useState<PartnerKind>("partner");
  const [showHidden, setShowHidden] = useState(false);
  const [cat, setCat] = useState("");
  const { data, error } = useCollection<Partner>("partners", [orderBy("createdAt", "desc"), limit(300)], "recent");

  const today = todayKST();
  const ofKind = (data ?? []).filter((p) => p.kind === tab);
  const visible = ofKind.filter((p) => (staff && showHidden) || isLive(p, today));
  const categories = Array.from(new Set(visible.map((p) => p.category).filter(Boolean)));
  const list = visible.filter((p) => !cat || p.category === cat);

  return (
    <div>
      <PageHeader
        title="제휴·홍보"
        desc="제휴 업체 혜택과 기업 홍보물"
        action={staff ? { href: `/partners/new?kind=${tab}`, label: "등록" } : null}
      />

      <div className="flex gap-1 border-b border-neutral-200">
        {(Object.keys(PARTNER_KIND_LABEL) as PartnerKind[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setCat("");
            }}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? "border-black" : "border-transparent text-neutral-500"}`}
          >
            {PARTNER_KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {categories.length > 1 &&
          ["", ...categories].map((c) => (
            <button
              key={c || "all"}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-full border px-3 py-1 text-xs ${cat === c ? "border-black bg-black text-white" : "border-neutral-300"}`}
            >
              {c || "전체"}
            </button>
          ))}
        {staff && (
          <label className="ml-auto flex items-center gap-1.5 text-xs text-neutral-600">
            <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
            기간 지난·예정 게시물도 보기
          </label>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        {!data ? (
          <Loading />
        ) : list.length === 0 ? (
          <Empty>{tab === "partner" ? "아직 제휴 업체가 없어요." : "지금 게시 중인 홍보물이 없어요."}</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/partners/${p.id}`} className="flex h-full flex-col overflow-hidden rounded-lg border border-neutral-200 hover:border-black">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image.url} alt="" className="aspect-[4/3] w-full bg-neutral-100 object-cover" loading="lazy" />
                  ) : (
                    <div className="flex aspect-[4/3] w-full items-center justify-center bg-neutral-50 text-3xl font-black text-neutral-200">
                      {p.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="flex-1 p-4">
                    <p className="text-xs text-neutral-500">
                      {p.category}
                      {!isLive(p, today) && <span className="ml-2 font-semibold text-amber-700">게시 기간 아님</span>}
                    </p>
                    <p className="mt-0.5 font-bold">{p.name}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{p.content}</p>
                    {p.endDate && tab === "promo" && <p className="mt-2 text-xs text-neutral-500">~ {p.endDate.replace(/-/g, ".")}</p>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
