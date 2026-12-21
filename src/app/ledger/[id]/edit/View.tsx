"use client";

import { useParams } from "next/navigation";
import { LedgerForm } from "@/components/ledger/LedgerForm";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import type { LedgerEntry } from "@/lib/content";
import { useDocument } from "@/lib/hooks/firestore";

export function EditLedger() {
  const { id } = useParams<{ id: string }>();
  const { data } = useDocument<LedgerEntry>("ledger", id);
  return (
    <RequireLogin perm="finance">
      <PageHeader title="회계내역 수정" />
      {data === undefined ? <Loading /> : data === null ? <Empty>없는 내역이에요.</Empty> : <LedgerForm initial={data} />}
    </RequireLogin>
  );
}
