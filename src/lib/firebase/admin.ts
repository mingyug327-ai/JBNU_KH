import "server-only";

import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function adminApp(): App {
  if (getApps().length) return getApp();
  // 로컬 시험(Firebase 에뮬레이터)에서는 서비스 계정 없이 프로젝트 ID만으로 연결한다.
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "demo-jbnu" });
  }
  // 서비스 계정 JSON 파일 내용을 통째로 FIREBASE_SERVICE_ACCOUNT 에 넣어도 되고,
  // client_email·private_key 를 따로 넣어도 된다.
  let json: { project_id?: string; client_email?: string; private_key?: string } = {};
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      json = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT 값이 올바른 JSON이 아니에요.");
    }
  }
  const projectId =
    json.project_id ?? process.env.FIREBASE_ADMIN_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = json.client_email ?? process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = (json.private_key ?? process.env.FIREBASE_ADMIN_PRIVATE_KEY)?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Firebase 관리자 환경변수(FIREBASE_SERVICE_ACCOUNT)가 설정되지 않았어요.");
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}

export const adminAuth = () => getAuth(adminApp());
export const adminDb = () => getFirestore(adminApp());
