// 에뮬레이터 + 로컬 서버(시각: 다음 수요일 10:00 KST)로 서버 API와 보안 규칙을 시험한다.
import { createRequire } from "node:module";
const require = createRequire(new URL("../package.json", import.meta.url));
const { initializeApp } = require("firebase/app");
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword } = require("firebase/auth");
const { getFirestore, connectFirestoreEmulator, collection, getDocs, query, where, doc, getDoc } = require("firebase/firestore");

const TODAY = process.env.E2E_TODAY; // 시험 기준일(수요일), run.sh가 넣어 준다
const D = (n) => { const d = new Date(`${TODAY}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BASE = "http://localhost:3123";
const AUTH = "http://127.0.0.1:9099";
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) { pass++; console.log("  ✓", msg); } else { fail++; console.log("  ✗", msg); } };

async function signUp(email) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "pass1234", returnSecureToken: true }),
  });
  const j = await r.json();
  return { token: j.idToken, uid: j.localId, email };
}
async function api(u, method, path, body) {
  const r = await fetch(BASE + path, {
    method, headers: { "content-type": "application/json", ...(u ? { authorization: `Bearer ${u.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
function clientFor(name) {
  const app = initializeApp({ apiKey: "demo-key", projectId: "demo-jbnu", appId: "1:1:web:1" }, name);
  const auth = getAuth(app); connectAuthEmulator(auth, AUTH, { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return { auth, db };
}
async function canRead(fn) { try { await fn(); return true; } catch { return false; } }

// 빈 상태에서 시작
await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-jbnu/databases/(default)/documents", { method: "DELETE" });
await fetch(`${AUTH}/emulator/v1/projects/demo-jbnu/accounts`, { method: "DELETE" });

console.log("가입");
const admin = await signUp("admin@test.com");
const s1 = await signUp("s1@test.com");
const s2 = await signUp("s2@test.com");
const duty = await signUp("duty@test.com");
ok((await api(null, "POST", "/api/profile", { name: "홍길동", studentId: "202600001", department: "경영학과", phone: "01011112222" })).status === 401, "로그인 없이 가입 거절");
ok((await api(admin, "POST", "/api/profile", { name: "김관리", studentId: "202600000", department: "경영학과", phone: "010-1111-2222" })).status === 200, "최고관리자 가입");
ok((await api(s1, "POST", "/api/profile", { name: "학생일", studentId: "202600001", department: "경제학부", phone: "010-1111-2222" })).status === 200, "학생1 가입");
ok((await api(s2, "POST", "/api/profile", { name: "학생이", studentId: "202600001", department: "무역학과", phone: "010-1111-2222" })).status === 409, "같은 학번 중복 거절");
ok((await api(s2, "POST", "/api/profile", { name: "학생이", studentId: "202600002", department: "무역학과", phone: "12345" })).status === 400, "잘못된 전화번호 거절");
ok((await api(s2, "POST", "/api/profile", { name: "학생이", studentId: "202600002", department: "무역학과" })).status === 400, "전화번호 없으면 거절");
ok((await api(s2, "POST", "/api/profile", { name: "학생이", studentId: "202600002", department: "무역학과", phone: "010 3333 4444" })).status === 200, "학생2 가입");
ok((await api(s2, "PATCH", "/api/profile", { phone: "010-5555-6666" })).status === 200, "본인 전화번호 변경");
ok((await api(duty, "POST", "/api/profile", { name: "공용PC", studentId: "202699999", department: "학생회", phone: "010-1111-2222" })).status === 200, "공용 계정 가입");
ok((await api(s1, "POST", "/api/profile", { name: "학생일", studentId: "202600011", department: "경제학부", phone: "010-1111-2222" })).status === 409, "두 번 가입 거절");

console.log("권한");
ok((await api(s1, "PATCH", `/api/admin/users/${duty.uid}`, { permissions: { welfare: true } })).status === 403, "학생은 권한 못 줌");
ok((await api(admin, "PATCH", `/api/admin/users/${duty.uid}`, { permissions: { welfare: true } })).status === 200, "관리자가 공용 계정에 복지 권한");

console.log("물품·시설 등록");
ok((await api(s1, "POST", "/api/content/items", { name: "우산", stock: 1, loanDays: 1 })).status === 403, "학생은 물품 등록 못 함");
ok((await api(duty, "POST", "/api/content/facilities", { name: "회의실", openMin: 540, closeMin: 1080, maxMin: 60 })).status === 200, "복지 권한은 시설 등록 가능");
ok((await api(duty, "POST", "/api/content/partners", { kind: "partner", name: "카페", content: "10%" })).status === 403, "복지 권한은 제휴 등록 못 함");
const item = await api(admin, "POST", "/api/content/items", { name: "우산", description: "", stock: 1, loanDays: 1, visible: true });
ok(item.status === 200, "관리자 물품 등록");
const item2 = await api(admin, "POST", "/api/content/items", { name: "보조배터리", stock: 5, loanDays: 0, visible: true });
const fac = await api(admin, "POST", "/api/content/facilities", { name: "세미나실", openMin: 540, closeMin: 1080, maxMin: 120, weekdaysOnly: true, visible: true });
ok(fac.status === 200, "관리자 시설 등록");
ok((await api(admin, "POST", "/api/content/facilities", { name: "x", openMin: 545, closeMin: 1080, maxMin: 120 })).status === 400, "30분 단위 아닌 시간 거절");

console.log("대여");
const r1 = await api(s1, "POST", "/api/rentals", { itemId: item.body.id });
ok(r1.status === 200, "학생1 우산 신청(홀드)");
ok((await api(s2, "POST", "/api/rentals", { itemId: item.body.id })).status === 409, "남은 수량 0이면 학생2 거절");
ok((await api(s1, "POST", "/api/rentals", { itemId: item2.body.id })).status === 400, "대기 중 신청 있으면 추가 신청 거절");
ok((await api(s2, "POST", `/api/rentals/${r1.body.id}`, { action: "cancel" })).status === 403, "남의 신청 취소 거절");
ok((await api(s1, "POST", `/api/rentals/${r1.body.id}`, { action: "approve" })).status === 403, "학생은 승인 못 함");
ok((await api(duty, "POST", `/api/rentals/${r1.body.id}`, { action: "approve" })).status === 400, "공용 계정은 당번 이름 없으면 거절");
ok((await api(duty, "POST", `/api/rentals/${r1.body.id}`, { action: "approve", dutyName: "박당번", verify: true })).status === 200, "당번 이름으로 승인 + 재학 확인");
ok((await api(s2, "POST", "/api/rentals", { itemId: item.body.id })).status === 409, "대여 중이라 여전히 0개");
ok((await api(duty, "POST", `/api/rentals/${r1.body.id}`, { action: "return", dutyName: "박당번" })).status === 200, "반납 처리");
const r2 = await api(s2, "POST", "/api/rentals", { itemId: item.body.id });
ok(r2.status === 200, "반납 후 학생2 신청 가능");
ok((await api(s2, "POST", `/api/rentals/${r2.body.id}`, { action: "cancel" })).status === 200, "학생2 본인 취소");
ok((await api(s2, "POST", "/api/rentals", { itemId: item.body.id })).status === 200, "취소 후 다시 신청 가능");
// 10분 지난 홀드: 에뮬레이터 관리자 권한으로 시각을 과거로 돌려 본다
{
  const r3 = (await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-jbnu/databases/(default)/documents/rentals?pageSize=50`, { headers: { authorization: "Bearer owner" } })).json()).documents
    .find((d) => d.fields.uid.stringValue === s2.uid && d.fields.status.stringValue === "held");
  const rid = r3.name.split("/").pop();
  const past = String(Date.now() - 60_000);
  await fetch(`http://127.0.0.1:8080/v1/projects/demo-jbnu/databases/(default)/documents/items/${item.body.id}?updateMask.fieldPaths=holds`, {
    method: "PATCH", headers: { authorization: "Bearer owner", "content-type": "application/json" },
    body: JSON.stringify({ fields: { holds: { mapValue: { fields: { [rid]: { integerValue: past } } } } } }),
  });
  await fetch(`http://127.0.0.1:8080/v1/projects/demo-jbnu/databases/(default)/documents/rentals/${rid}?updateMask.fieldPaths=expiresAt`, {
    method: "PATCH", headers: { authorization: "Bearer owner", "content-type": "application/json" },
    body: JSON.stringify({ fields: { expiresAt: { integerValue: past } } }),
  });
  const r4 = await api(s1, "POST", "/api/rentals", { itemId: item.body.id });
  ok(r4.status === 200, "10분 지난 홀드는 풀려서 다른 학생이 신청 가능");
  const st = (await (await fetch(`http://127.0.0.1:8080/v1/projects/demo-jbnu/databases/(default)/documents/rentals/${rid}`, { headers: { authorization: "Bearer owner" } })).json()).fields.status.stringValue;
  ok(st === "expired", "지난 신청은 '시간 초과'로 바뀜");
  ok((await api(s2, "POST", "/api/rentals", { itemId: item2.body.id })).status === 200, "시간 초과된 학생도 다른 물품 신청 가능");
  await api(s1, "POST", `/api/rentals/${r4.body.id}`, { action: "cancel" });
}
ok((await api(admin, "PATCH", `/api/admin/users/${s1.uid}`, { suspended: true })).status === 200, "학생1 대여 정지");
ok((await api(s1, "POST", "/api/rentals", { itemId: item2.body.id })).status === 403, "정지된 학생 신청 거절");
await api(admin, "PATCH", `/api/admin/users/${s1.uid}`, { suspended: false });

console.log("시설예약 (서버 시각 수요일 10:00)");
const fid = fac.body.id;
const b1 = await api(s1, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 660, endMin: 720, purpose: "회의", headcount: 3 });
ok(b1.status === 200, "오늘 11:00~12:00 예약");
ok((await api(s2, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 690, endMin: 750, purpose: "회의", headcount: 2 })).status === 409, "겹치는 시간 거절");
ok((await api(s2, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 720, endMin: 780, purpose: "회의", headcount: 2 })).status === 200, "바로 뒤 12:00~13:00 가능");
ok((await api(s2, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 540, endMin: 600, purpose: "회의", headcount: 2 })).status === 400, "지난 시간 거절");
ok((await api(s1, "POST", "/api/reservations", { facilityId: fid, date: D(1), startMin: 600, endMin: 780, purpose: "회의", headcount: 2 })).status === 400, "최대 2시간 초과 거절");
ok((await api(s1, "POST", "/api/reservations", { facilityId: fid, date: D(3), startMin: 600, endMin: 660, purpose: "회의", headcount: 2 })).status === 400, "평일만 시설 주말 거절");
ok((await api(s1, "POST", "/api/reservations", { facilityId: fid, date: D(28), startMin: 600, endMin: 660, purpose: "회의", headcount: 2 })).status === 400, "14일 넘는 날짜 거절");
ok((await api(s1, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 840, endMin: 900, purpose: "회의", headcount: 2 })).status === 400, "같은 날 같은 시설 두 번 거절");
ok((await api(s2, "POST", `/api/reservations/${b1.body.id}`, { action: "cancel" })).status === 403, "남의 예약 취소 거절");
ok((await api(s1, "POST", `/api/reservations/${b1.body.id}`, { action: "noshow" })).status === 403, "학생은 노쇼 처리 못 함");
ok((await api(duty, "POST", `/api/reservations/${b1.body.id}`, { action: "noshow", dutyName: "박당번" })).status === 400, "시작 전 노쇼 처리 거절");
ok((await api(s1, "POST", `/api/reservations/${b1.body.id}`, { action: "cancel" })).status === 200, "본인 예약 취소");
ok((await api(s2, "POST", "/api/reservations", { facilityId: fid, date: D(0), startMin: 660, endMin: 720, purpose: "회의", headcount: 2 })).status === 400, "학생2는 같은 날 이미 예약 있어 거절");

console.log("분실물");
ok((await api(s1, "POST", "/api/content/lost", { title: "지갑", foundDate: D(-1) })).status === 403, "학생은 분실물 등록 못 함");
const lost = await api(duty, "POST", "/api/content/lost", { title: "지갑", place: "1호관", foundDate: D(-1), description: "" });
ok(lost.status === 200, "복지 권한 분실물 등록");
ok((await api(duty, "PATCH", `/api/content/lost/${lost.body.id}`, { title: "지갑", foundDate: D(-1), status: "returned" })).status === 200, "찾아감 처리");

console.log("행사 신청");
ok((await api(s1, "POST", "/api/content/events", { title: "축제", startDate: D(7) })).status === 403, "학생은 행사 등록 못 함");
const ev = await api(admin, "POST", "/api/content/events", { kind: "event", title: "축제", startDate: D(7), regEnabled: true, capacity: 1, questions: ["연락처"] });
ok(ev.status === 200, "행사 등록(정원 1, 질문 1)");
ok((await api(s1, "POST", `/api/events/${ev.body.id}/register`, { answers: [] })).status === 400, "질문 답 없으면 거절");
ok((await api(s1, "POST", `/api/events/${ev.body.id}/register`, { answers: ["010-0000-0000"] })).status === 200, "학생1 신청");
ok((await api(s1, "POST", `/api/events/${ev.body.id}/register`, { answers: ["x"] })).status === 400, "중복 신청 거절");
ok((await api(s2, "POST", `/api/events/${ev.body.id}/register`, { answers: ["x"] })).status === 409, "정원 차서 학생2 거절");
ok((await api(s1, "DELETE", `/api/events/${ev.body.id}/register`)).status === 200, "학생1 취소");
ok((await api(s2, "POST", `/api/events/${ev.body.id}/register`, { answers: ["x"] })).status === 200, "자리 나서 학생2 신청");
const past = await api(admin, "POST", "/api/content/events", { kind: "event", title: "지난 행사", startDate: D(0), regEnabled: true });
ok((await api(s1, "POST", `/api/events/${past.body.id}/register`, { answers: [] })).status === 400, "마감 지난 행사 거절");
const acad = await api(admin, "POST", "/api/content/events", { kind: "academic", title: "종강", startDate: D(1), regEnabled: true });
ok((await api(s1, "POST", `/api/events/${acad.body.id}/register`, { answers: [] })).status === 400, "학사일정은 신청 안 받음");

console.log("보안 규칙 (브라우저에서 직접 읽기)");
const anon = clientFor("anon");
const c1 = clientFor("c1"); await signInWithEmailAndPassword(c1.auth, "s1@test.com", "pass1234");
const cd = clientFor("cd"); await signInWithEmailAndPassword(cd.auth, "duty@test.com", "pass1234");
ok(await canRead(() => getDocs(collection(anon.db, "items"))), "로그인 없이 물품 목록 읽기 가능");
ok(await canRead(() => getDocs(collection(anon.db, "lost"))), "로그인 없이 분실물 읽기 가능");
ok(await canRead(() => getDoc(doc(anon.db, `facilities/${fid}/days/${D(0)}`))), "로그인 없이 예약 현황(시간만) 읽기 가능");
const day = (await getDoc(doc(anon.db, `facilities/${fid}/days/${D(0)}`))).data();
ok(day && !JSON.stringify(day).includes("202600"), "예약 현황에 학번 등 개인정보 없음");
ok(!(await canRead(() => getDocs(collection(anon.db, "rentals")))), "로그인 없이 대여 기록 못 읽음");
ok(!(await canRead(() => getDocs(collection(c1.db, "rentals")))), "학생이 전체 대여 기록 못 읽음");
ok(await canRead(() => getDocs(query(collection(c1.db, "rentals"), where("uid", "==", s1.uid)))), "학생이 내 대여 기록 읽음");
ok(await canRead(() => getDocs(query(collection(c1.db, "reservations"), where("uid", "==", s1.uid)))), "학생이 내 예약 읽음");
ok(!(await canRead(() => getDocs(query(collection(c1.db, "reservations"), where("date", "==", D(0)))))), "학생이 날짜별 전체 예약 못 읽음");
ok(await canRead(() => getDocs(query(collection(cd.db, "reservations"), where("date", "==", D(0))))), "복지 권한은 날짜별 예약 읽음");
ok(await canRead(() => getDocs(query(collection(cd.db, "rentals"), where("status", "in", ["held", "out"])))), "복지 권한은 대여 처리 목록 읽음");
ok(!(await canRead(() => getDocs(query(collection(cd.db, "registrations"), where("eventId", "==", ev.body.id))))), "복지 권한은 행사 명단 못 읽음");
ok(await canRead(() => getDocs(query(collection(c1.db, "registrations"), where("uid", "==", s1.uid)))), "학생이 내 행사 신청 읽음");
ok(!(await canRead(() => getDocs(collection(c1.db, "users")))), "학생이 회원 목록 못 읽음");
ok(!(await canRead(() => getDocs(collection(cd.db, "auditLog")))), "복지 권한은 작업기록 못 읽음");
const u1 = (await getDoc(doc(c1.db, `users/${s1.uid}`))).data();
ok(u1?.verified === true, "대여 승인 때 재학 확인 처리 반영");

console.log("행사 삭제 시 명단 삭제");
ok((await api(admin, "DELETE", `/api/content/events/${ev.body.id}`)).status === 200, "행사 삭제");
const cs2 = clientFor("c2"); await signInWithEmailAndPassword(cs2.auth, "s2@test.com", "pass1234");
const left2 = await getDocs(query(collection(cs2.db, "registrations"), where("uid", "==", s2.uid)));
ok(left2.size === 0, "명단도 함께 지워짐");

console.log("공개 통계");
{
  const r = await fetch(BASE + "/api/stats");
  const j = await r.json();
  const v = Object.fromEntries(j.stats.map((x) => [x.key, x.value]));
  ok(r.headers.get("access-control-allow-origin") === "*", "다른 사이트에서 읽기 허용(CORS)");
  ok(v.members === 4 && v.rentals === 1 && v.reservations === 1 && v.registrations === 0, `합계 맞음 ${JSON.stringify(v)}`);
  ok(j.daily.length === 14 && j.daily[13].date === D(0) && j.daily[13].count === 2, "최근 14일 일별 건수(오늘 2건)");
  ok(!JSON.stringify(j).match(/2026000|학생일|@test/), "이름·학번·메일 없음");
}

console.log(`\n결과: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
