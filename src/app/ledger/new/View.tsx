"use client";

import { LedgerForm } from "@/components/ledger/LedgerForm";
import { PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";

export function NewLedger() {
  return (
    <RequireLogin perm="finance">
      <PageHeader title="회계내역 등록" />
      <LedgerForm />
    </RequireLogin>
  );
}
