import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { asCollection, requireContentPerm, validate } from "@/lib/server/content";
import {
  errorResponse,
  getCaller,
  HttpError,
  requireAdmin,
  writeAudit,
} from "@/lib/server/session";

type Ctx = RouteContext<"/api/content/[collection]/[id]">;

/** 글 수정. 회계내역은 수정 사유를 받고 이전 내용을 history에 남긴다. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { collection, id } = await ctx.params;
    const col = asCollection(collection);
    const caller = await getCaller(req);
    requireContentPerm(caller, col);

    const body = await req.json().catch(() => ({}));
    const data = validate(col, body);
    const db = adminDb();
    const ref = db.collection(col).doc(id);
    const now = Date.now();

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpError(404, "글을 찾을 수 없어요.");
      if (col === "ledger") {
        const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";
        if (!reason) throw new HttpError(400, "회계내역을 고칠 때는 수정 사유를 적어 주세요.");
        const before = { ...snap.data() };
        delete before.revisions;
        tx.create(ref.collection("history").doc(), {
          at: now,
          byUid: caller.uid,
          byName: caller.profile?.name ?? "",
          reason,
          before,
        });
        tx.update(ref, { ...data, updatedAt: now, revisions: FieldValue.increment(1) });
      } else {
        tx.update(ref, { ...data, updatedAt: now });
      }
    });

    await writeAudit(caller, `${col}.update`, `${col}/${id}`, data);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** 글 삭제. 회계내역은 투명성을 위해 최고관리자만 지울 수 있다. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const { collection, id } = await ctx.params;
    const col = asCollection(collection);
    const caller = await getCaller(req);
    if (col === "ledger") requireAdmin(caller);
    else requireContentPerm(caller, col);

    const db = adminDb();
    const ref = db.collection(col).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpError(404, "글을 찾을 수 없어요.");
    await db.recursiveDelete(ref);
    if (col === "events") {
      // 행사를 지우면 신청 명단도 함께 지운다.
      const regs = await db.collection("registrations").where("eventId", "==", id).get();
      const w = db.bulkWriter();
      regs.docs.forEach((d) => w.delete(d.ref));
      await w.close();
    }
    await writeAudit(caller, `${col}.delete`, `${col}/${id}`, snap.data() ?? {});
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
