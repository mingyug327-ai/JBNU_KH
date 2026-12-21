import { Suspense } from "react";
import { Loading } from "@/components/PageHeader";
import { EditNotice } from "./View";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EditNotice />
    </Suspense>
  );
}
