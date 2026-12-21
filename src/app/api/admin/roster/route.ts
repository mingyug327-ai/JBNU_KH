import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, requireAdmin, writeAudit } from "@/lib/server/session";
import { normalizeName, normalizeStudentId, STUDENT_ID_PATTERN } from "@/lib/types";

const MAX_ROWS = 10000;

/**
 * 학생회 명단 일괄 업로드. 학번을 문서 id로 덮어써서(추가·갱신) 저장하고,
 * 아직 '미확인'인 회원 중 학번·이름이 맞는 사람을 자동으로 '확인됨'으로 바꾼다.
 * body: { rows: { studentId, name }[], replace?: boolean }
 */
export async function POST(req: Request) {
  try {
    const caller = await getCaller(req);
    requireAdmin(caller);

    const body = await req.json().catch(() => ({}));
    const raw: unknown[] = Array.isArray(body.rows) ? body.rows : [];
    if (!raw.length) throw new HttpError(400, "명단이 비어 있어요.");
    if (raw.length > MAX_ROWS) throw new HttpError(400, `한 번에 ${MAX_ROWS}명까지 올릴 수 있어요.`);

    const rows = new Map<string, string>();
    let skipped = 0;
    for (const r of raw) {
      const rec = (r ?? {}) as Record<string, unknown>;
      const studentId = normalizeStudentId(rec.studentId);
      const name = String(rec.name ?? "").trim();
      if (!STUDENT_ID_PATTERN.test(studentId) || !name) {
        skipped++;
        continue;
      }
      rows.set(studentId, name);
    }
    if (!rows.size) throw new HttpError(400, "학번·이름을 읽을 수 있는 줄이 없어요.");

    const db = adminDb();
    const writer = db.bulkWriter();
    let removed = 0;
    if (body.replace === true) {
      const existing = await db.collection("roster").select().get();
      for (const d of existing.docs) {
        if (!rows.has(d.id)) {
          writer.delete(d.ref);
          removed++;
        }
      }
    }
    const now = Date.now();
    for (const [studentId, name] of rows) {
      writer.set(db.collection("roster").doc(studentId), { name, updatedAt: now });
    }

    // 미확인 회원 재대조
    const pending = await db.collection("users").where("verified", "==", false).get();
    let matched = 0;
    for (const d of pending.docs) {
      const rosterName = rows.get(d.get("studentId"));
      if (rosterName && normalizeName(rosterName) === normalizeName(d.get("name"))) {
        writer.update(d.ref, { verified: true, verifiedBy: "roster", updatedAt: now });
        matched++;
      }
    }
    await writer.close();

    await writeAudit(caller, "roster.upload", "roster", {
      count: rows.size,
      skipped,
      removed,
      matched,
      replace: body.replace === true,
    });
    return Response.json({ count: rows.size, skipped, removed, matched });
  } catch (e) {
    return errorResponse(e);
  }
}
