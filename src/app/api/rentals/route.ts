import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, writeAudit } from "@/lib/server/session";
import {
  availableCount,
  HOLD_MS,
  MAX_ACTIVE_RENTALS,
  rentalWindow,
  type Item,
  type Rental,
} from "@/lib/welfare";

/**
 * 복지물품 대여 신청: 물품을 10분 동안 잡아 두고(홀드), 학생회실에서 확인 후 대여한다.
 * 10분 안에 오지 않으면 홀드가 저절로 풀린다(다음 신청 때 정리).
 */
export async function POST(req: Request) {
  try {
    const caller = await getCaller(req);
    const profile = caller.profile;
    if (!profile) throw new HttpError(403, "먼저 이름·학번을 입력해 주세요.");
    if (profile.suspended) throw new HttpError(403, "대여가 정지된 상태예요. 학생회실에 문의해 주세요.");

    const now = Date.now();
    const window = rentalWindow(now);
    if (!window.open) throw new HttpError(400, window.reason);

    const body = (await req.json().catch(() => ({}))) as { itemId?: unknown };
    const itemId = typeof body.itemId === "string" ? body.itemId : "";
    if (!itemId) throw new HttpError(400, "물품을 골라 주세요.");

    const db = adminDb();
    const itemRef = db.collection("items").doc(itemId);
    const rentalRef = db.collection("rentals").doc();
    const mine = db.collection("rentals").where("uid", "==", caller.uid);

    const rental = await db.runTransaction(async (tx) => {
      const [itemSnap, mineSnap] = await Promise.all([tx.get(itemRef), tx.get(mine)]);
      if (!itemSnap.exists) throw new HttpError(404, "없는 물품이에요.");
      const item = { ...(itemSnap.data() as Item), id: itemSnap.id };
      if (!item.visible) throw new HttpError(400, "지금은 대여하지 않는 물품이에요.");

      const active = mineSnap.docs
        .map((d) => d.data() as Rental)
        .filter((r) => r.status === "out" || (r.status === "held" && r.expiresAt > now));
      if (active.some((r) => r.status === "held")) {
        throw new HttpError(400, "이미 방문 대기 중인 신청이 있어요. 먼저 학생회실에서 받아 가거나 취소해 주세요.");
      }
      if (active.some((r) => r.itemId === itemId)) throw new HttpError(400, "이미 이 물품을 빌리고 있어요.");
      if (active.length >= MAX_ACTIVE_RENTALS) {
        throw new HttpError(400, `한 번에 ${MAX_ACTIVE_RENTALS}개까지 빌릴 수 있어요. 반납 후 다시 신청해 주세요.`);
      }
      if (availableCount(item, now) <= 0) throw new HttpError(409, "남은 수량이 없어요.");

      // 시간이 지난 홀드는 정리하면서 신청 기록도 '시간 초과'로 바꾼다.
      const holds: Record<string, number> = {};
      for (const [rid, exp] of Object.entries(item.holds ?? {})) {
        if (exp === 0 || exp > now) holds[rid] = exp;
        else tx.update(db.collection("rentals").doc(rid), { status: "expired" });
      }
      const expiresAt = now + HOLD_MS;
      holds[rentalRef.id] = expiresAt;
      tx.update(itemRef, { holds });

      const data: Omit<Rental, "id"> = {
        itemId,
        itemName: item.name,
        uid: caller.uid,
        userName: profile.name,
        studentId: profile.studentId,
        department: profile.department,
        status: "held",
        createdAt: now,
        expiresAt,
      };
      tx.create(rentalRef, data);
      return data;
    });

    await writeAudit(caller, "rentals.hold", `rentals/${rentalRef.id}`, { itemId, itemName: rental.itemName });
    return Response.json({ id: rentalRef.id, expiresAt: rental.expiresAt });
  } catch (e) {
    return errorResponse(e);
  }
}
