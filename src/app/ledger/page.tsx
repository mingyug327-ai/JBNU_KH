import { Suspense } from "react";
import { Loading } from "@/components/PageHeader";
import { LedgerView } from "./LedgerView";

export const metadata = { title: "회계내역" };

export default function LedgerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LedgerView />
    </Suspense>
  );
}
