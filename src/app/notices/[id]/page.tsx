import { Suspense } from "react";
import { Loading } from "@/components/PageHeader";
import { NoticeDetail } from "./View";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NoticeDetail />
    </Suspense>
  );
}
