// 브라우저로 실제 화면을 눌러 보는 시험 (에뮬레이터 + 시각 수요일 10:00 KST)
const { chromium } = require("playwright");
const TODAY = process.env.E2E_TODAY; // 시험 기준일(수요일), run.sh가 넣어 준다
const D = (n) => { const d = new Date(`${TODAY}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const BASE = "http://localhost:3123";
const AUTH = "http://127.0.0.1:9099";
const SHOT = process.env.SHOT_DIR || "/tmp/jbnu-e2e-shots";
require("fs").mkdirSync(SHOT, { recursive: true });
const offset = Number(process.env.TIME_OFFSET_MS || 0);
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? "  ✓" : "  ✗", m); };

async function signUp(email) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "pass1234", returnSecureToken: true }),
  });
  return r.json();
}
async function signIn(email) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "pass1234", returnSecureToken: true }),
  });
  return r.json();
}
async function api(token, method, path, body) {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

async function newPage(browser, mobile) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.clock.install({ time: Date.now() + offset });
  page.on("dialog", (d) => d.accept(d.type() === "prompt" ? "학생증 불일치" : undefined));
  page.on("pageerror", (e) => console.log("    [page error]", e.message));
  return page;
}
async function login(page, email) {
  await page.goto(BASE + "/");
  await page.waitForFunction(() => typeof window.__emuSignIn === "function", null, { timeout: 15000 });
  await page.evaluate((e) => window.__emuSignIn(e, "pass1234"), email);
}

(async () => {
  const browser = await chromium.launch();
  const admin = await signIn("admin@test.com");

  // 행사 하나 (신청 받는 것) 준비
  await api(admin.idToken, "POST", "/api/content/events", { kind: "event", title: "경상대학 송년 행사", startDate: D(6), time: "18:00~21:00", place: "경상대학 1호관", description: "함께해요!", regEnabled: true, capacity: 50, questions: ["연락처"] });
  await api(admin.idToken, "POST", "/api/content/events", { kind: "academic", title: "겨울방학 시작", startDate: D(1), endDate: D(3) });

  console.log("새 학생: 로그인 → 첫 정보 입력");
  await signUp("new@test.com");
  const p = await newPage(browser, true);
  await login(p, "new@test.com");
  await p.waitForURL(/onboarding/, { timeout: 15000 });
  ok(true, "첫 로그인하면 정보 입력 화면으로 이동");
  await p.getByLabel("이름", { exact: true }).fill("새내기");
  await p.getByLabel("학번", { exact: true }).fill("202612345");
  await p.getByLabel("학과", { exact: true }).fill("회계학과");
  await p.getByLabel("휴대폰 번호", { exact: true }).fill("010-1234-5678");
  await p.locator('input[type="checkbox"]').check();
  await p.screenshot({ path: `${SHOT}/01-onboarding.png` });
  await p.getByRole("button", { name: "시작하기" }).click();
  await p.waitForURL((u) => !u.pathname.startsWith("/onboarding"), { timeout: 15000 });
  ok(true, "정보 입력 후 이동");

  console.log("복지물품 대여");
  await p.goto(BASE + "/rental");
  await p.getByText("지금 신청할 수 있어요").waitFor({ timeout: 15000 });
  ok(true, "운영시간 안내: 지금 신청 가능");
  const btn = p.getByRole("button", { name: "대여 신청" }).first();
  await btn.waitFor();
  await p.screenshot({ path: `${SHOT}/02-rental.png`, fullPage: true });
  await btn.click();
  await p.getByText("학생회실 방문 대기").waitFor({ timeout: 15000 });
  ok(true, "신청하면 '방문 대기'와 남은 시간이 보임");
  await p.screenshot({ path: `${SHOT}/03-rental-held.png`, fullPage: true });

  console.log("공용 PC: 대여 승인");
  const d = await newPage(browser, false);
  await login(d, "duty@test.com");
  await d.goto(BASE + "/rental/manage");
  await d.getByPlaceholder("이름").fill("박당번");
  await d.getByText("새내기 · 202612345").waitFor({ timeout: 15000 });
  ok(true, "대기 목록에 신청자 이름·학번이 보임");
  await d.screenshot({ path: `${SHOT}/04-manage.png`, fullPage: true });
  await d.locator("li", { hasText: "새내기" }).getByRole("checkbox").check();
  await d.locator("li", { hasText: "새내기" }).getByRole("button", { name: "대여 승인" }).click();
  await d.getByText("대여 중 1건").waitFor({ timeout: 15000 });
  ok(true, "승인하면 '대여 중'으로 옮겨짐");
  await p.getByText(/대여 중 · /).waitFor({ timeout: 15000 });
  ok(true, "학생 화면에도 바로 '대여 중' 표시");

  console.log("시설예약");
  await p.goto(BASE + "/facilities");
  await p.getByRole("button", { name: new RegExp(`^${Number(D(1).slice(5, 7))}/${Number(D(1).slice(8))}\\(`) }).click();
  await p.getByRole("button", { name: "10:00", exact: true }).click();
  await p.getByRole("button", { name: "10:30", exact: true }).click();
  await p.getByText("10:00~11:00 (1시간)").waitFor();
  await p.getByLabel("사용 목적").fill("스터디");
  await p.screenshot({ path: `${SHOT}/05-facility-select.png`, fullPage: true });
  await p.getByRole("button", { name: "예약하기" }).click();
  await p.getByText("예약됐어요").waitFor({ timeout: 15000 });
  ok(true, "예약 완료 메시지");
  ok(await p.getByRole("button", { name: "10:00", exact: true }).isDisabled(), "예약된 칸은 막힘");
  await p.screenshot({ path: `${SHOT}/06-facility-done.png`, fullPage: true });

  console.log("달력·행사 신청");
  await p.goto(BASE + "/calendar");
  await p.getByRole("button", { name: "경상대학 송년 행사" }).first().click();
  await p.getByLabel("연락처").fill("010-1234-5678");
  await p.screenshot({ path: `${SHOT}/07-calendar.png`, fullPage: true });
  await p.getByRole("button", { name: "신청하기" }).click();
  await p.getByText("신청 완료").waitFor({ timeout: 15000 });
  ok(true, "행사 신청 완료");

  console.log("마이페이지");
  await p.goto(BASE + "/mypage");
  await p.getByText("경상대학 송년 행사").waitFor({ timeout: 15000 });
  ok(await p.getByText(/10:00~11:00/).first().isVisible(), "마이페이지에 예약 내역");
  ok(await p.getByText("확인됨").isVisible(), "현장 확인 후 '재학 확인됨'");
  await p.screenshot({ path: `${SHOT}/08-mypage.png`, fullPage: true });

  console.log("관리자: 행사 명단, 분실물, 회원");
  const a = await newPage(browser, false);
  await login(a, "admin@test.com");
  await a.goto(BASE + "/calendar/manage");
  await a.getByRole("button", { name: /명단 보기/ }).first().click();
  await a.getByText("010-1234-5678").waitFor({ timeout: 15000 });
  ok(true, "명단에 답변까지 보임");
  const [dl] = await Promise.all([a.waitForEvent("download"), a.getByRole("button", { name: /CSV/ }).click()]);
  const csv = require("fs").readFileSync(await dl.path(), "utf8");
  ok(csv.startsWith("\uFEFF") && csv.includes("새내기") && csv.includes("010-1234-5678"), "CSV에 한글 명단 (엑셀용 BOM)");
  await a.screenshot({ path: `${SHOT}/09-roster.png`, fullPage: true });
  await a.goto(BASE + "/lost");
  await a.getByRole("button", { name: "습득물 등록" }).click();
  await a.getByLabel("물건 이름").fill("검정 우산");
  await a.getByRole("button", { name: "등록" }).click();
  await a.getByRole("heading", { name: "검정 우산" }).waitFor({ timeout: 15000 });
  ok(true, "분실물 등록 후 목록에 보임");
  await a.screenshot({ path: `${SHOT}/10-lost.png`, fullPage: true });
  await a.goto(BASE + "/admin");
  await a.getByText("새내기").first().waitFor({ timeout: 15000 });
  ok(true, "관리 화면 회원 목록");
  await a.screenshot({ path: `${SHOT}/11-admin.png`, fullPage: true });

  console.log("모바일 화면 (홈)");
  const h = await newPage(browser, true);
  await h.goto(BASE + "/");
  await h.waitForTimeout(1500);
  await h.screenshot({ path: `${SHOT}/12-home-mobile.png`, fullPage: true });
  const overflow = await h.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  ok(!overflow, "모바일에서 가로 스크롤 없음");

  console.log(`\n결과: ${pass} 통과, ${fail} 실패`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("  ✗ 중단:", e.message.split("\n")[0]); process.exit(1); });
