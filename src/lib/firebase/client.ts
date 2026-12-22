"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** 환경변수가 아직 없으면 사이트는 열리되 로그인 기능만 꺼진다. */
export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | null = null;

/** 로컬 시험용: NEXT_PUBLIC_FIREBASE_EMULATOR=1 이면 내 컴퓨터의 Firebase 에뮬레이터에 붙는다. */
const useEmulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "1";

function firebaseApp(): FirebaseApp {
  if (!firebaseConfigured) throw new Error("Firebase 환경변수가 설정되지 않았어요.");
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(config);
    if (useEmulator) {
      connectAuthEmulator(getAuth(app), "http://127.0.0.1:9099", { disableWarnings: true });
      connectFirestoreEmulator(getFirestore(app), "127.0.0.1", 8080);
      // 자동 시험에서 구글 팝업 없이 로그인하기 위한 통로 (에뮬레이터에서만 생긴다)
      (window as unknown as Record<string, unknown>).__emuSignIn = (email: string, pw: string) =>
        signInWithEmailAndPassword(getAuth(app!), email, pw);
    }
  }
  return app;
}

export function clientAuth(): Auth {
  return getAuth(firebaseApp());
}

export function clientDb(): Firestore {
  return getFirestore(firebaseApp());
}
