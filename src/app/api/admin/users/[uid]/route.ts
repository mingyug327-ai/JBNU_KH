import { adminDb } from "@/lib/firebase/admin";
import {
  errorResponse,
  getCaller,
  HttpError,
  requireAdmin,
  requirePermission,
  writeAudit,
} from "@/lib/server/session";
import {
  normalizeStudentId,
  PERMISSION_KEYS,
  roleFor,
  STUDENT_ID_PATTERN,
  type Permissions,
  type UserProfile,
} from "@/lib/types";

/**
 * 회원 정보 변경.
 * - permissions, name, studentId, department: 최고관리자만
 * - verified(재학 확인), suspended(대여 정지): 최고관리자 또는 복지 권한
 * body에 dutyName(당번 이름)을 주면 작업기록에 함께 남긴다.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/users/[uid]">) {
  try {
    const { uid } = await ctx.params;
    const caller = await getCaller(req);
    const body = await req.json().catch(() => ({}));

    const db = adminDb();
    const ref = db.collection("users").doc(uid);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, "회원을 찾을 수 없어요.");
    const target = snap.data() as UserProfile;

    const update: Partial<UserProfile> = {};

    if (body.permissions !== undefined) {
      requireAdmin(caller);
      if (target.role === "admin") throw new HttpError(400, "최고관리자의 권한은 바꿀 수 없어요.");
      const perms: Permissions = {};
      for (const k of PERMISSION_KEYS) perms[k] = body.permissions?.[k] === true;
      update.permissions = perms;
      update.role = roleFor(perms, target.role);
    }

    for (const field of ["name", "department"] as const) {
      if (body[field] !== undefined) {
        requireAdmin(caller);
        const v = String(body[field]).trim();
        if (!v) throw new HttpError(400, "빈 값은 저장할 수 없어요.");
        update[field] = v;
      }
    }
    if (body.studentId !== undefined) {
      requireAdmin(caller);
      const sid = normalizeStudentId(body.studentId);
      if (!STUDENT_ID_PATTERN.test(sid)) throw new HttpError(400, "학번을 확인해 주세요.");
      if (sid !== target.studentId) {
        const dup = await db.collection("users").where("studentId", "==", sid).limit(1).get();
        if (!dup.empty) throw new HttpError(409, "같은 학번으로 가입한 회원이 있어요.");
      }
      update.studentId = sid;
    }

    if (body.verified !== undefined) {
      requirePermission(caller, "welfare");
      update.verified = body.verified === true;
      update.verifiedBy = update.verified ? "manual" : null;
    }
    if (body.suspended !== undefined) {
      requirePermission(caller, "welfare");
      update.suspended = body.suspended === true;
    }

    if (!Object.keys(update).length) throw new HttpError(400, "바꿀 내용이 없어요.");
    update.updatedAt = Date.now();
    await ref.update(update);

    const dutyName = typeof body.dutyName === "string" ? body.dutyName.trim().slice(0, 20) : undefined;
    await writeAudit(caller, "user.update", `users/${uid}`, { ...update }, dutyName || undefined);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
