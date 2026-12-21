import { Suspense } from "react";
import { Loading } from "@/components/PageHeader";
import { NewLedger } from "./View";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NewLedger />
    </Suspense>
  );
}
