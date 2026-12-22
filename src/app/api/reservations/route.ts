import { adminDb } from "@/lib/firebase/admin";
import { errorResponse, getCaller, HttpError, writeAudit } from "@/lib/server/session";
import {
  addDays,
  BOOK_AHEAD_DAYS,
  kstParts,
  SLOT_MIN,
  weekdayOf,
  type Facility,
  type FacilityDay,
  type Reservation,
} from "@/lib/welfare";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 시설예약: 승인 없이 바로 확정. 같은 시설·같은 시간에 겹치면 막는다.
 * 공개용 현황은 facilities/{id}/days/{date} 에 개인정보 없이 시간만 적는다.
 */
export async function POST(req: Request) {
  try {
    const caller = await getCaller(req);
    const profile = caller.profile;
    if (!profile) throw new HttpError(403, "먼저 이름·학번을 입력해 주세요.");
    if (profile.suspended) throw new HttpError(403, "이용이 정지된 상태예요. 학생회실에 문의해 주세요.");

    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const facilityId = typeof b.facilityId === "string" ? b.facilityId : "";
    const date = typeof b.date === "string" && DATE.test(b.date) ? b.date : "";
    const startMin = Number(b.startMin);
    const endMin = Number(b.endMin);
    const purpose = typeof b.purpose === "string" ? b.purpose.trim().slice(0, 100) : "";
    const headcount = Number(b.headcount);
    if (!facilityId || !date) throw new HttpError(400, "시설과 날짜를 골라 주세요.");
    if (!Number.isInteger(startMin) || !Number.isInteger(endMin) || startMin % SLOT_MIN || endMin % SLOT_MIN || endMin <= startMin) {
      throw new HttpError(400, "시간을 다시 골라 주세요.");
    }
    if (!purpose) throw new HttpError(400, "사용 목적을 적어 주세요.");
    if (!Number.isInteger(headcount) || headcount < 1 || headcount > 300) throw new HttpError(400, "인원을 확인해 주세요.");

    const now = kstParts(Date.now());
    if (date < now.date || date > addDays(now.date, BOOK_AHEAD_DAYS - 1)) {
      throw new HttpError(400, `오늘부터 ${BOOK_AHEAD_DAYS}일 안에서만 예약할 수 있어요.`);
    }
    if (date === now.date && startMin <= now.minutes) throw new HttpError(400, "이미 지난 시간이에요.");

    const db = adminDb();
    const facRef = db.collection("facilities").doc(facilityId);
    const dayRef = facRef.collection("days").doc(date);
    const resRef = db.collection("reservations").doc();
    const mine = db.collection("reservations").where("uid", "==", caller.uid).where("date", "==", date);

    const data = await db.runTransaction(async (tx) => {
      const [facSnap, daySnap, mineSnap] = await Promise.all([tx.get(facRef), tx.get(dayRef), tx.get(mine)]);
      if (!facSnap.exists) throw new HttpError(404, "없는 시설이에요.");
      const f = facSnap.data() as Facility;
      if (!f.visible) throw new HttpError(400, "지금은 예약을 받지 않는 시설이에요.");
      if (f.weekdaysOnly && [0, 6].includes(weekdayOf(date))) throw new HttpError(400, "주말에는 예약할 수 없는 시설이에요.");
      if (startMin < f.openMin || endMin > f.closeMin) throw new HttpError(400, "예약 가능 시간을 벗어났어요.");
      if (endMin - startMin > f.maxMin) throw new HttpError(400, `한 번에 최대 ${f.maxMin / 60}시간까지 예약할 수 있어요.`);

      if (mineSnap.docs.some((d) => {
        const r = d.data() as Reservation;
        return r.facilityId === facilityId && r.status === "confirmed";
      })) {
        throw new HttpError(400, "같은 날 이 시설은 한 번만 예약할 수 있어요.");
      }

      const slots = (daySnap.exists ? (daySnap.data() as FacilityDay).slots : undefined) ?? {};
      if (Object.values(slots).some((s) => s.s < endMin && startMin < s.e)) {
        throw new HttpError(409, "방금 다른 사람이 그 시간을 예약했어요. 다른 시간을 골라 주세요.");
      }

      const data: Omit<Reservation, "id"> = {
        facilityId,
        facilityName: f.name,
        date,
        startMin,
        endMin,
        uid: caller.uid,
        userName: profile.name,
        studentId: profile.studentId,
        purpose,
        headcount,
        status: "confirmed",
        createdAt: Date.now(),
      };
      tx.set(dayRef, { slots: { [resRef.id]: { s: startMin, e: endMin } } }, { merge: true });
      tx.create(resRef, data);
      return data;
    });

    await writeAudit(caller, "reservations.create", `reservations/${resRef.id}`, {
      facilityName: data.facilityName,
      date,
      startMin,
      endMin,
    });
    return Response.json({ id: resRef.id });
  } catch (e) {
    return errorResponse(e);
  }
}
