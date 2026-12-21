"use client";

import { useParams } from "next/navigation";
import { NoticeForm } from "@/components/notices/NoticeForm";
import { Empty, Loading, PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";
import type { Notice } from "@/lib/content";
import { useDocument } from "@/lib/hooks/firestore";

export default function EditNotice() {
  const { id } = useParams<{ id: string }>();
  const { data } = useDocument<Notice>("notices", id);
  return (
    <RequireLogin perm="promo">
      <PageHeader title="공지 수정" />
      {data === undefined ? <Loading /> : data === null ? <Empty>없는 공지예요.</Empty> : <NoticeForm initial={data} />}
    </RequireLogin>
  );
}
