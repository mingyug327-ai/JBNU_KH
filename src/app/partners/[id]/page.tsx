import { Suspense } from "react";
import { Loading } from "@/components/PageHeader";
import { PartnerDetail } from "./View";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PartnerDetail />
    </Suspense>
  );
}
