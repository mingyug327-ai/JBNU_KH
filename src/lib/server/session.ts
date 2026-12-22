import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import type { PermissionKey, UserProfile } from "@/lib/types";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface Caller {
  uid: string;
  email: string | null;
  provider: "google" | "kakao";
  profile: UserProfile | null;
}

/** Authorization: Bearer <Firebase ID 토큰> 을 확인하고 회원 문서를 함께 읽는다. */
export async function getCaller(req: Request): Promise<Caller> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "로그인이 필요해요.");
  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(token);
  } catch (e) {
    console.warn("verifyIdToken failed", (e as { code?: string }).code ?? e);
    throw new HttpError(401, "로그인이 만료됐어요. 다시 로그인해 주세요.");
  }
  const snap = await adminDb().collection("users").doc(decoded.uid).get();
  return {
    uid: decoded.uid,
    email: decoded.email ?? null,
    provider: decoded.uid.startsWith("kakao:") ? "kakao" : "google",
    profile: snap.exists ? (snap.data() as UserProfile) : null,
  };
}

export function isAdmin(c: Caller): boolean {
  return c.profile?.role === "admin";
}

export function requireAdmin(c: Caller) {
  if (!isAdmin(c)) throw new HttpError(403, "최고관리자만 할 수 있어요.");
}

/** 공용 계정 등 최고관리자가 아닌 집행부는 처리할 때 당번 이름을 남긴다. */
export function dutyNameOf(caller: Caller, v: unknown): string | undefined {
  const name = typeof v === "string" ? v.trim().slice(0, 20) : "";
  if (!isAdmin(caller) && !name) throw new HttpError(400, "처리하는 당번 이름을 적어 주세요.");
  return name || undefined;
}

export function requirePermission(c: Caller, key: PermissionKey) {
  if (isAdmin(c)) return;
  if (!c.profile?.permissions?.[key]) throw new HttpError(403, "이 작업을 할 권한이 없어요.");
}

/** SUPER_ADMIN_EMAILS(쉼표 구분)에 있는 구글 계정은 첫 가입 때 최고관리자가 된다. */
export function isSuperAdminEmail(email: string | null): boolean {
  if (!email) return false;
  const list = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export async function writeAudit(
  actor: Caller,
  action: string,
  target: string,
  detail: Record<string, unknown> = {},
  dutyName?: string,
) {
  await adminDb()
    .collection("auditLog")
    .add({
      actorUid: actor.uid,
      actorName: actor.profile?.name ?? null,
      dutyName: dutyName ?? null,
      action,
      target,
      detail,
      at: FieldValue.serverTimestamp(),
    });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "서버 오류가 났어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
}
