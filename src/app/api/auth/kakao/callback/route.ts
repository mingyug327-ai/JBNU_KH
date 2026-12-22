import { NextResponse, type NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";

const STATE_COOKIE = "kakao_oauth_state";

function fail(req: NextRequest, code: string) {
  console.warn("kakao login fail", code);
  const res = NextResponse.redirect(new URL(`/login?error=${code}`, req.url));
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth/kakao" });
  return res;
}

/**
 * 카카오 인가 코드를 받아 카카오 회원번호를 확인한 뒤,
 * Firebase 커스텀 토큰(uid = "kakao:<회원번호>")을 만들어 /login/kakao 로 넘긴다.
 * 토큰은 서버 로그에 남지 않도록 URL 해시(#)로 전달한다.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  if (params.get("error")) return fail(req, "kakao_cancelled");

  const code = params.get("code");
  const state = params.get("state");
  const saved = req.cookies.get(STATE_COOKIE)?.value;
  if (!code || !state || !saved || state !== saved) return fail(req, "kakao_state");

  const clientId = process.env.KAKAO_REST_API_KEY;
  if (!clientId) return fail(req, "kakao_not_configured");

  try {
    const form = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      redirect_uri: new URL("/api/auth/kakao/callback", req.url).toString(),
      code,
    });
    if (process.env.KAKAO_CLIENT_SECRET) form.set("client_secret", process.env.KAKAO_CLIENT_SECRET);

    const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: form,
      cache: "no-store",
    });
    if (!tokenRes.ok) {
      console.error("kakao token error", tokenRes.status, await tokenRes.text());
      return fail(req, "kakao_token");
    }
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const meRes = await fetch("https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${access_token}` },
      cache: "no-store",
    });
    if (!meRes.ok) {
      console.error("kakao profile error", meRes.status, await meRes.text());
      return fail(req, "kakao_profile");
    }
    const me = (await meRes.json()) as { id: number };

    const firebaseToken = await adminAuth().createCustomToken(`kakao:${me.id}`, { provider: "kakao" });
    const res = NextResponse.redirect(new URL(`/login/kakao#token=${encodeURIComponent(firebaseToken)}`, req.url));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth/kakao" });
    return res;
  } catch (e) {
    console.error(e);
    return fail(req, "kakao_server");
  }
}
