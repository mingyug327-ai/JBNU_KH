"use client";

import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { clientAuth, clientDb, firebaseConfigured } from "@/lib/firebase/client";
import type { PermissionKey, UserProfile } from "@/lib/types";

interface AuthState {
  /** Firebase 로그인 상태를 아직 확인 중 */
  loading: boolean;
  user: User | null;
  /** 첫 정보 입력 전이면 null */
  profile: UserProfile | null;
  configured: boolean;
  logout: () => Promise<void>;
  can: (perm: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseConfigured);
  const [profileReady, setProfileReady] = useState(true);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(clientAuth(), (u) => {
      setUser(u);
      setProfile(null);
      setProfileReady(!u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(clientDb(), "users", user.uid),
      (snap) => {
        setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
        setProfileReady(true);
      },
      () => setProfileReady(true),
    );
  }, [user]);

  const value: AuthState = {
    loading: !authReady || !profileReady,
    user,
    profile,
    configured: firebaseConfigured,
    logout: () => signOut(clientAuth()),
    can: (perm) => profile?.role === "admin" || profile?.permissions?.[perm] === true,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider 안에서만 쓸 수 있어요.");
  return ctx;
}

/** 로그인한 사용자의 ID 토큰을 붙여 서버 API를 부른다. */
export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const u = clientAuth().currentUser;
  if (!u) throw new Error("로그인이 필요해요.");
  const token = await u.getIdToken();
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers, Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "요청이 실패했어요.");
  return data as T;
}
