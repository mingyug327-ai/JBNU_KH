/** 로그인 후 돌아갈 주소는 사이트 안 경로만 허용한다. */
export function safeNext(v: string | null | undefined, fallback = "/"): string {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  return v;
}
