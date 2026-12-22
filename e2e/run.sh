#!/usr/bin/env bash
# 로컬 자동 시험: Firebase 에뮬레이터 + 시험용 빌드로 가입·대여·예약·행사 신청·권한을 확인한다.
# 필요: Java 21 이상, firebase-tools 15 (npx), Playwright(UI 시험)
# 실제 Firebase·Vercel 데이터는 건드리지 않는다(가짜 프로젝트 demo-jbnu).
set -euo pipefail
cd "$(dirname "$0")/.."
HERE="$(pwd)/e2e"

export NEXT_PUBLIC_FIREBASE_API_KEY=demo-key
export NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-jbnu.firebaseapp.com
export NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-jbnu
export NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-jbnu.appspot.com
export NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=1
export NEXT_PUBLIC_FIREBASE_APP_ID=1:1:web:1
export NEXT_PUBLIC_FIREBASE_EMULATOR=1
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export SUPER_ADMIN_EMAILS=admin@test.com
# 학생회실 운영시간 안에서 시험하려고 모든 시계를 '다음 수요일 10:00 KST'로 옮긴다.
export TIME_OFFSET_MS=$(node -e '
const kst = new Date(Date.now() + 9 * 3600e3);
const add = ((3 - kst.getUTCDay() + 7) % 7) || 7;
const t = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + add, 1, 0);
console.log(t - Date.now());')
export E2E_TODAY=$(node -e 'console.log(new Date(Date.now()+Number(process.env.TIME_OFFSET_MS)+9*3600e3).toISOString().slice(0,10))')

NODE_OPTIONS="--require $HERE/time.cjs" npx -y firebase-tools@15 emulators:start --only auth,firestore --project demo-jbnu >/tmp/jbnu-emu.log 2>&1 &
EMU=$!
npm run build >/tmp/jbnu-build.log 2>&1
NODE_OPTIONS="--require $HERE/time.cjs" PORT=3123 npx next start >/tmp/jbnu-srv.log 2>&1 &
SRV=$!
trap 'kill $SRV $EMU 2>/dev/null; pkill -f cloud-firestore-emulator || true' EXIT
until grep -q "All emulators ready" /tmp/jbnu-emu.log; do sleep 2; done
sleep 3

NODE_OPTIONS="--require $HERE/time.cjs" node "$HERE/api-test.mjs"
node "$HERE/ui-test.cjs"
echo "다 끝나면 'npm run build'로 실제 설정 빌드를 다시 만드세요."
