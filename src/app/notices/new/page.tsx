"use client";

import { NoticeForm } from "@/components/notices/NoticeForm";
import { PageHeader } from "@/components/PageHeader";
import { RequireLogin } from "@/components/RequireLogin";

export default function NewNotice() {
  return (
    <RequireLogin perm="promo">
      <PageHeader title="공지 쓰기" />
      <NoticeForm />
    </RequireLogin>
  );
}
