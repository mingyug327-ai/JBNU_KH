"use client";

import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { PartnerForm } from "@/components/partners/PartnerForm";
import { RequireLogin } from "@/components/RequireLogin";

export function NewPartnerForm() {
  const kind = useSearchParams().get("kind") === "promo" ? "promo" : "partner";
  return (
    <RequireLogin perm="external">
      <PageHeader title="제휴·홍보 등록" />
      <PartnerForm defaultKind={kind} />
    </RequireLogin>
  );
}
