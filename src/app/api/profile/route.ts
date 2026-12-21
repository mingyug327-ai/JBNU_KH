import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, isSuperAdminEmail } from "@/lib/server/session";
import {
  normalizeName,
  normalizeStudentId,
  STUDENT_ID_PATTERN,
  type UserProfile,
} from "@/lib/types";

/** 첫 로그인 때 이름·학번·학과를 한 번 등록한다. 명단과 맞으면 바로 '확인됨'. */
export async function POST(req: Request) {
  try {
    const caller = await getCaller(req);
    if (caller.profile) throw new HttpError(409, "이미 정보를 등록했어요.");

    const body = await req.json().catch(() => ({}));
    const name = String(body.name ?? "").trim();
    const studentId = normalizeStudentId(body.studentId);
    const department = String(body.department ?? "").trim();
    if (name.length < 2 || name.length > 20) throw new HttpError(400, "이름을 확인해 주세요.");
    if (!STUDENT_ID_PATTERN.test(studentId)) throw new HttpError(400, "학번은 숫자만 입력해 주세요.");
    if (!department || department.length > 30) throw new HttpError(400, "학과를 입력해 주세요.");

    const db = adminDb();
    const dup = await db.collection("users").where("studentId", "==", studentId).limit(1).get();
    if (!dup.empty) {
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
