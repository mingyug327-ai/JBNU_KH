"use client";

import { useParams } from "next/navigation";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { PartnerForm } from "@/components/partners/PartnerForm";
import { RequireLogin } from "@/components/RequireLogin";
import type { Partner } from "@/lib/content";
import { useDocument } from "@/lib/hooks/firestore";

export function EditPartner() {
  const { id } = useParams<{ id: string }>();
  const { data } = useDocument<Partner>("partners", id);
  return (
    <RequireLogin perm="external">
      <PageHeader title="제휴·홍보 수정" />
      {data === undefined ? <Loading /> : data === null ? <Empty>없는 게시물이에요.</Empty> : <PartnerForm initial={data} />}
    </RequireLogin>
  );
}
