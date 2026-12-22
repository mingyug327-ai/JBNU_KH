import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import {
  dutyNameOf,
  errorResponse,
  getCaller,
  HttpError,
  requirePermission,
  writeAudit,
} from "@/lib/server/session";
import { addDays, availableCount, kstParts, type Item, type Rental } from "@/lib/welfare";

type Action = "cancel" | "approve" | "reject" | "return";

/**
 * 대여 처리.
 * cancel: 신청자가 방문 전 취소 / approve: 학생회실에서 확인 후 대여 / reject: 대여 거절 / return: 반납
 */
export async function POST(req: Request, ctx: RouteContext<"/api/rentals/[id]">) {
  try {
    const { id } = await ctx.params;
    const caller = await getCaller(req);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action as Action;
    if (!["cancel", "approve", "reject", "return"].includes(action)) throw new HttpError(400, "잘못된 요청이에요.");

    const staffAction = action !== "cancel";
    if (staffAction) requirePermission(caller, "welfare");
    const dutyName = staffAction ? dutyNameOf(caller, body.dutyName) : undefined;
    const verify = action === "approve" && body.verify === true;
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 100) : "";

    const db = adminDb();
    const ref = db.collection("rentals").doc(id);
    const now = Date.now();
    const by = dutyName ?? caller.profile?.name ?? "";

    const rental = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new HttpError(404, "신청을 찾을 수 없어요.");
      const r = snap.data() as Rental;
      const itemRef = db.collection("items").doc(r.itemId);
      const itemSnap = await tx.get(itemRef);
      const item = itemSnap.exists ? (itemSnap.data() as Item) : null;

      if (action === "cancel") {
        if (r.uid !== caller.uid) throw new HttpError(403, "본인 신청만 취소할 수 있어요.");
        if (r.status !== "held") throw new HttpError(400, "이미 처리된 신청이에요.");
      }
      if ((action === "approve" || action === "reject") && r.status !== "held") {
        throw new HttpError(400, "방문 대기 중인 신청만 처리할 수 있어요.");
      }
      if (action === "return" && r.status !== "out") throw new HttpError(400, "대여 중인 물품만 반납할 수 있어요.");

      if (action === "approve") {
        if (!item) throw new HttpError(404, "물품이 지워졌어요.");
        // 10분이 지났더라도 남은 수량이 있으면 대여해 준다.
        if (r.expiresAt <= now) {
          const holds = { ...(item.holds ?? {}) };
          delete holds[id];
          if (availableCount({ stock: item.stock, holds }, now) <= 0) {
            throw new HttpError(409, "10분이 지나 홀드가 풀렸고, 남은 수량도 없어요.");
          }
        }
        const dueDate = addDays(kstParts(now).date, item.loanDays ?? 0);
        tx.update(itemRef, { [`holds.${id}`]: 0 });
        tx.update(ref, { status: "out", approvedAt: now, approvedBy: by, dueDate });
        if (verify) {
          tx.update(db.collection("users").doc(r.uid), { verified: true, verifiedBy: "manual", updatedAt: now });
        }
      } else {
        if (item) tx.update(itemRef, { [`holds.${id}`]: FieldValue.delete() });
        if (action === "return") tx.update(ref, { status: "returned", returnedAt: now, returnedBy: by });
        else tx.update(ref, { status: "cancelled", cancelledAt: now, cancelReason: action === "reject" ? reason || "거절" : "본인 취소" });
      }
      return r;
    });

    await writeAudit(
      caller,
      `rentals.${action}`,
      `rentals/${id}`,
      { itemName: rental.itemName, userName: rental.userName, studentId: rental.studentId, ...(verify ? { verify } : {}), ...(reason ? { reason } : {}) },
      dutyName,
    );
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
