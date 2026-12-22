import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { addDays, kstParts } from "@/lib/welfare";

/**
 * 공개 이용 현황 (포트폴리오 등 다른 사이트에서 읽는다).
 * 이름·학번·개별 기록 없이 합계만 내보낸다. 서버에서 60초 캐시.
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export async function GET() {
  await connection(); // 빌드 때 미리 만들지 않고 요청 때 계산한다(결과는 아래에서 60초 캐시)
  try {
    const body = await getStats();
    return Response.json(body, {
      headers: { ...CORS, "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=60" },
    });
  } catch (e) {
    console.error("stats failed", e);
    return Response.json({ error: "통계를 불러오지 못했어요." }, { status: 500, headers: CORS });
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

const DAYS = 14;

async function getStats() {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });

  const db = adminDb();
  const now = Date.now();
  const today = kstParts(now).date;
  const firstDay = addDays(today, -(DAYS - 1));
  const since = Date.parse(`${firstDay}T00:00:00+09:00`);

  const count = async (q: FirebaseFirestore.Query) => (await q.count().get()).data().count;
  const [members, rentals, reservations, registrations, rentalDocs, resDocs, regDocs] = await Promise.all([
    count(db.collection("users")),
    // 대여: 실제로 승인돼 빌려 간 건(대여 중 + 반납)
    count(db.collection("rentals").where("status", "in", ["out", "returned"])),
    // 예약·신청: 취소 뺀 건
    count(db.collection("reservations").where("status", "in", ["confirmed", "noshow"])),
    count(db.collection("registrations")),
    db.collection("rentals").where("approvedAt", ">=", since).select("approvedAt", "status").get(),
    db.collection("reservations").where("createdAt", ">=", since).select("createdAt", "status").get(),
    db.collection("registrations").where("createdAt", ">=", since).select("createdAt").get(),
  ]);

  const daily = new Map<string, number>();
  for (let i = 0; i < DAYS; i++) daily.set(addDays(firstDay, i), 0);
  const bump = (ms: unknown) => {
    if (typeof ms !== "number") return;
    const d = kstParts(ms).date;
    if (daily.has(d)) daily.set(d, daily.get(d)! + 1);
  };
  rentalDocs.docs.forEach((d) => ["out", "returned"].includes(d.get("status")) && bump(d.get("approvedAt")));
  resDocs.docs.forEach((d) => d.get("status") !== "cancelled" && bump(d.get("createdAt")));
  regDocs.docs.forEach((d) => bump(d.get("createdAt")));

  return {
    updatedAt: new Date(now).toISOString(),
    stats: [
      { key: "members", label: "가입한 학생", value: members },
      { key: "rentals", label: "물품 대여", value: rentals },
      { key: "reservations", label: "시설예약", value: reservations },
      { key: "registrations", label: "행사 신청", value: registrations },
    ],
    daily: [...daily].map(([date, count]) => ({ date, count })),
  };
}
