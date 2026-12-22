import { FieldValue } from "firebase-admin/firestore";
import { todayKST } from "@/lib/content";
import { deadlineOf, regId, regState, type CalEvent, type Registration } from "@/lib/events";
import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, writeAudit } from "@/lib/server/session";

type Ctx = RouteContext<"/api/events/[id]/register">;

/** 행사 신청. 정원이 차면 마감, 한 사람당 한 번. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const caller = await getCaller(req);
    const profile = caller.profile;
    if (!profile) throw new HttpError(403, "먼저 이름·학번을 입력해 주세요.");

    const body = (await req.json().catch(() => ({}))) as { answers?: unknown };
    const db = adminDb();
    const evRef = db.collection("events").doc(id);
    const regRef = db.collection("registrations").doc(regId(id, caller.uid));
    const today = todayKST();

    const ev = await db.runTransaction(async (tx) => {
      const [evSnap, regSnap] = await Promise.all([tx.get(evRef), tx.get(regRef)]);
      if (!evSnap.exists) throw new HttpError(404, "없는 행사예요.");
      const ev = { ...(evSnap.data() as CalEvent), id };
      if (regSnap.exists) throw new HttpError(400, "이미 신청했어요.");
      const state = regState(ev, today);
      if (state === "none") throw new HttpError(400, "신청을 받지 않는 일정이에요.");
      if (state === "closed") throw new HttpError(400, "신청 기간이 끝났어요.");
      if (state === "full") throw new HttpError(409, "정원이 다 찼어요.");

      const raw = Array.isArray(body.answers) ? body.answers : [];
      const answers = ev.questions.map((q, i) => {
        const a = typeof raw[i] === "string" ? raw[i].trim().slice(0, 500) : "";
        if (!a) throw new HttpError(400, `"${q}"에 답해 주세요.`);
        return a;
      });

      const data: Omit<Registration, "id"> = {
        eventId: id,
        eventTitle: ev.title,
        eventDate: ev.startDate,
        uid: caller.uid,
        name: profile.name,
        studentId: profile.studentId,
        department: profile.department,
        answers,
        createdAt: Date.now(),
      };
      tx.create(regRef, data);
      tx.update(evRef, { registered: FieldValue.increment(1) });
      return ev;
    });

    await writeAudit(caller, "events.register", `registrations/${regRef.id}`, { eventTitle: ev.title });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** 신청 취소. 본인은 마감일까지, 행사 권한은 언제든(?uid=로 대상 지정). */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const caller = await getCaller(req);
    const target = new URL(req.url).searchParams.get("uid") || caller.uid;
    const staff = caller.profile?.role === "admin" || caller.profile?.permissions?.event === true;
    if (target !== caller.uid && !staff) throw new HttpError(403, "본인 신청만 취소할 수 있어요.");

    const db = adminDb();
    const evRef = db.collection("events").doc(id);
    const regRef = db.collection("registrations").doc(regId(id, target));
    const today = todayKST();

    const reg = await db.runTransaction(async (tx) => {
      const [evSnap, regSnap] = await Promise.all([tx.get(evRef), tx.get(regRef)]);
      if (!regSnap.exists) throw new HttpError(404, "신청 내역이 없어요.");
      if (evSnap.exists) {
        const ev = evSnap.data() as CalEvent;
        if (!staff && today > deadlineOf(ev)) throw new HttpError(400, "신청 마감일이 지나 취소할 수 없어요. 행사 담당에게 문의해 주세요.");
        tx.update(evRef, { registered: FieldValue.increment(-1) });
      }
      tx.delete(regRef);
      return regSnap.data() as Registration;
    });

    await writeAudit(caller, "events.unregister", `registrations/${regRef.id}`, {
      eventTitle: reg.eventTitle,
      name: reg.name,
      studentId: reg.studentId,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
