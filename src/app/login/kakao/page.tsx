"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clientAuth } from "@/lib/firebase/client";
import { safeNext } from "@/lib/safeNext";

/** 서버가 URL 해시로 넘긴 Firebase 커스텀 토큰으로 로그인을 마친다. */
export default function KakaoComplete() {
  const router = useRouter();
  const done = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    history.replaceState(null, "", window.location.pathname);
    const next = safeNext(sessionStorage.getItem("login_next"));
    sessionStorage.removeItem("login_next");
    if (!token) {
      router.replace("/login?error=kakao_token");
      return;
    }
    signInWithCustomToken(clientAuth(), token)
      .then(() => router.replace(`/login?next=${encodeURIComponent(next)}`))
      .catch((e: { code?: string }) => {
        console.error(e);
        setError(e?.code ?? "unknown");
      });
  }, [router]);

  return (
    <p className="py-24 text-center text-sm text-neutral-500">
      {error ? `카카오 로그인에 실패했어요. 다시 시도해 주세요. (${error})` : "카카오 로그인 중…"}
    </p>
  );
}
