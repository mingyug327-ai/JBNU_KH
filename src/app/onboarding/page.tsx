import type { Metadata } from "next";
import { Suspense } from "react";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "처음 오셨네요" };

export default function OnboardingPage() {
  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="text-2xl font-bold">처음 오셨네요</h1>
      <p className="mt-2 text-sm text-neutral-600">
        학생회 서비스를 쓰려면 아래 정보를 한 번만 입력해 주세요. 학생회 명단과 맞으면 바로 재학 확인이 끝나요.
      </p>
      <Suspense>
        <OnboardingForm />
      </Suspense>
    </div>
  );
}
