# 전북대학교 경상대학 학생회 사이트

제59대 학생회 「백」의 통합 서비스 사이트. 복지물품 대여, 시설예약, 분실물, 회계내역 공개, 제휴·홍보, 공지, 학사일정·행사 달력을 한곳에서 제공한다.

- 화면: Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, 글꼴 Pretendard
- 로그인·데이터: Firebase Authentication(구글, 카카오 커스텀 토큰), Firestore(서울 리전)
- 배포: Vercel (main 브랜치 자동 배포)

## 로그인 구조

- **구글**: Firebase 기본 구글 로그인(팝업).
- **카카오**: `/api/auth/kakao/start` → 카카오 로그인 → `/api/auth/kakao/callback`에서 카카오 회원번호 확인 → Firebase 커스텀 토큰(`uid = kakao:<회원번호>`) 발급 → `/login/kakao`에서 로그인 완료.
- 처음 로그인하면 `/onboarding`에서 이름·학번·학과를 한 번 입력한다(`POST /api/profile`). 학생회 명단(`roster`)과 학번·이름이 맞으면 바로 "확인됨".
- `SUPER_ADMIN_EMAILS`에 있는 구글 계정은 첫 가입 때 최고관리자가 된다.

## 권한

| 역할 | 설명 |
| --- | --- |
| student | 로그인한 학생 |
| staff | 권한(복지/재정/대외/행사/홍보) 중 하나 이상을 받은 집행부 |
| admin | 최고관리자. 명단 업로드, 권한 부여·회수 |

회원 문서(`users`), 명단(`roster`), 작업기록(`auditLog`)은 서버 API(관리자 SDK)만 쓴다. 규칙은 `firestore.rules`.

## 환경변수

`.env.example` 참고. 로컬에서는 `.env.local`, 배포는 Vercel 프로젝트 설정에 넣는다.

## 개발

```bash
npm install
npm run dev
```

## Firestore 보안 규칙 배포

Firebase 콘솔 → Firestore Database → 규칙 탭에 `firestore.rules` 내용을 붙여 넣고 게시한다.
(또는 `npx firebase-tools deploy --only firestore:rules`)
