import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import {
  dutyNameOf,
  errorResponse,
  getCaller,
  HttpError,
  isAdmin,
  writeAudit,
} from "@/lib/server/session";
import { kstParts, type Reservation } from "@/lib/welfare";

/**
 * 예약 처리.
 * cancel: 본인은 시작 전까지, 복지 권한은 언제든 / noshow: 복지 권한, 시작 시간 이후
 */
export async function POST(req: Request, ctx: RouteContext<"/api/reservations/[id]">) {
  try {
    const { id } = await ctx.params;
    const caller = await getCaller(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action;
    if (action !== "cancel" && action !== "noshow") throw new HttpError(400, "잘못된 요청이에요.");

    const welfare = isAdmin(caller) || caller.profile?.permissions?.welfare === true;
    const db = adminDb();
    const ref = db.collection("reservations").doc(id);
    const now = kstParts(Date.now());
    let dutyName: string | undefined;

    const r = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpError(404, "예약을 찾을 수 없어요.");
      const r = snap.data() as Reservation;
      if (r.status !== "confirmed") throw new HttpError(400, "이미 처리된 예약이에요.");
      const started = r.date < now.date || (r.date === now.date && r.startMin <= now.minutes);
      const own = r.uid === caller.uid;

      if (action === "cancel") {
        if (!own && !welfare) throw new HttpError(403, "본인 예약만 취소할 수 있어요.");
        if (own && !welfare && started) throw new HttpError(400, "시작 시간이 지난 예약은 취소할 수 없어요.");
        if (!own) dutyName = dutyNameOf(caller, body.dutyName);
        const dayRef = db.collection("facilities").doc(r.facilityId).collection("days").doc(r.date);
        tx.set(dayRef, { slots: { [id]: FieldValue.delete() } }, { merge: true });
        tx.update(ref, { status: "cancelled", cancelledAt: Date.now() });
      } else {
        if (!welfare) throw new HttpError(403, "이 작업을 할 권한이 없어요.");
        if (!started) throw new HttpError(400, "시작 시간이 지나야 노쇼로 기록할 수 있어요.");
        dutyName = dutyNameOf(caller, body.dutyName);
        tx.update(ref, { status: "noshow" });
        tx.update(db.collection("users").doc(r.uid), { noShowCount: FieldValue.increment(1) });
      }
      return r;
    });

    await writeAudit(
      caller,
      `reservations.${action}`,
      `reservations/${id}`,
      { facilityName: r.facilityName, date: r.date, userName: r.userName, studentId: r.studentId },
      dutyName,
    );
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
