import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="text-2xl font-bold">로그인</h1>
      <p className="mt-2 text-sm text-neutral-600">
        대여·예약·행사 신청은 로그인 후에 할 수 있어요. 처음 로그인하면 이름, 학번, 학과를 한 번만 입력해요.
      </p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
