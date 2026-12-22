"use client";

import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { clientAuth } from "@/lib/firebase/client";
import { safeNext } from "@/lib/safeNext";

const ERRORS: Record<string, string> = {
  kakao_cancelled: "카카오 로그인을 취소했어요.",
  kakao_state: "로그인 요청이 만료됐어요. 다시 시도해 주세요.",
  kakao_not_configured: "카카오 로그인 설정이 아직 끝나지 않았어요.",
  kakao_token: "카카오 로그인에 실패했어요. 다시 시도해 주세요.",
  kakao_profile: "카카오 계정 정보를 받지 못했어요.",
  kakao_server: "서버 오류로 로그인하지 못했어요.",
};

const noopSubscribe = () => () => {};

/** 구글은 앱 안 브라우저(웹뷰)에서 로그인을 막는다. */
function detectInApp(): "kakao" | "other" | null {
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/Instagram|FBAN|FBAV|NAVER|Line\//i.test(ua)) return "other";
  return null;
}

export function LoginForm() {
  const { user, profile, loading, configured } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(ERRORS[params.get("error") ?? ""] ?? null);
  const [busy, setBusy] = useState(false);
  const inApp = useSyncExternalStore(noopSubscribe, detectInApp, () => null);

  useEffect(() => {
    if (loading || !user) return;
    router.replace(profile ? next : `/onboarding?next=${encodeURIComponent(next)}`);
  }, [loading, user, profile, next, router]);

  async function google() {
    setError(null);
    setBusy(true);
    try {
      await signInWithPopup(clientAuth(), new GoogleAuthProvider());
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        setError("구글 로그인에 실패했어요. 다시 시도해 주세요.");
      }
    } finally {
      setBusy(false);
    }
  }

  function kakao() {
    sessionStorage.setItem("login_next", next);
    // API 경로가 카카오로 리다이렉트하므로 전체 페이지 이동이 필요하다.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/api/auth/kakao/start";
  }

  function openExternal() {
    window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(window.location.href)}`;
  }

  if (!configured) {
    return <p className="mt-8 rounded-md bg-neutral-100 p-4 text-sm">로그인 설정이 아직 끝나지 않았어요.</p>;
  }

  return (
    <div className="mt-8 space-y-3">
      <button type="button" onClick={kakao} className="btn w-full bg-[#FEE500] py-3 text-[15px] text-black/85 hover:brightness-95">
        <KakaoIcon /> 카카오로 계속하기
      </button>

      {inApp ? (
        <div className="rounded-md border border-neutral-300 p-4 text-sm">
          <p>앱 안의 브라우저에서는 구글 로그인이 막혀 있어요. 카카오로 로그인하거나 다른 브라우저로 열어 주세요.</p>
          {inApp === "kakao" && (
            <button type="button" onClick={openExternal} className="btn-outline mt-3 w-full">
              기본 브라우저로 열기
            </button>
          )}
        </div>
      ) : (
        <button type="button" onClick={google} disabled={busy} className="btn-outline w-full py-3 text-[15px]">
          <GoogleIcon /> 구글로 계속하기
        </button>
      )}

      <p className="text-xs text-neutral-500">이미 가입했다면 처음 가입한 방법(카카오 또는 구글)으로 로그인해 주세요.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function KakaoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.13-2.73c.54.06 1.08.1 1.64.1 5.52 0 10-3.48 10-7.82S17.52 3 12 3z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
