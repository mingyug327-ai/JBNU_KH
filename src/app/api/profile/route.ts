import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, isSuperAdminEmail } from "@/lib/server/session";
import {
  normalizeName,
  normalizePhone,
  PHONE_PATTERN,
  normalizeStudentId,
  STUDENT_ID_PATTERN,
  type UserProfile,
} from "@/lib/types";

/** 첫 로그인 때 이름·학번·학과·전화번호를 한 번 등록한다. 명단과 맞으면 바로 '확인됨'. */
export async function POST(req: Request) {
  try {
    const caller = await getCaller(req);
    if (caller.profile) throw new HttpError(409, "이미 정보를 등록했어요.");

    const body = await req.json().catch(() => ({}));
    const name = String(body.name ?? "").trim();
    const studentId = normalizeStudentId(body.studentId);
    const department = String(body.department ?? "").trim();
    const phone = normalizePhone(body.phone);
    if (name.length < 2 || name.length > 20) throw new HttpError(400, "이름을 확인해 주세요.");
    if (!STUDENT_ID_PATTERN.test(studentId)) throw new HttpError(400, "학번은 숫자만 입력해 주세요.");
    if (!department || department.length > 30) throw new HttpError(400, "학과를 입력해 주세요.");
    if (!PHONE_PATTERN.test(phone)) throw new HttpError(400, "휴대폰 번호를 확인해 주세요. 예: 010-1234-5678");

    const db = adminDb();
    const dup = await db.collection("users").where("studentId", "==", studentId).limit(1).get();
    if (!dup.empty) {
      const other = dup.docs[0].get("provider");
      if (other && other !== caller.provider) {
        const how = other === "kakao" ? "카카오" : "구글";
        throw new HttpError(
          409,
          `이 학번은 ${how}로 가입돼 있어요. 아래 '다른 방법으로 로그인'을 눌러 ${how}로 로그인해 주세요.`,
        );
      }
      throw new HttpError(409, "이미 가입된 학번이에요. 본인 학번이 맞다면 학생회실에 문의해 주세요.");
    }

    const roster = await db.collection("roster").doc(studentId).get();
    const onRoster = roster.exists && normalizeName(roster.get("name")) === normalizeName(name);
    const superAdmin = caller.provider === "google" && isSuperAdminEmail(caller.email);

    const now = Date.now();
    const profile: UserProfile = {
      uid: caller.uid,
      name,
      studentId,
      department,
      phone,
      email: caller.email,
      provider: caller.provider,
      role: superAdmin ? "admin" : "student",
      permissions: {},
      verified: onRoster,
      verifiedBy: onRoster ? "roster" : null,
      suspended: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection("users").doc(caller.uid).create(profile);
    return Response.json({ profile });
  } catch (e) {
    return errorResponse(e);
  }
}

/** 본인 전화번호만 바꾼다(예전 가입자 등록용 포함). */
export async function PATCH(req: Request) {
  try {
    const caller = await getCaller(req);
    if (!caller.profile) throw new HttpError(403, "먼저 정보를 등록해 주세요.");
    const body = await req.json().catch(() => ({}));
    const phone = normalizePhone(body.phone);
    if (!PHONE_PATTERN.test(phone)) throw new HttpError(400, "휴대폰 번호를 확인해 주세요. 예: 010-1234-5678");
    await adminDb().collection("users").doc(caller.uid).update({ phone, updatedAt: Date.now() });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
