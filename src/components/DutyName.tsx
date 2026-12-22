"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";

/* 학생회실 공용 계정에서 처리할 때 남기는 당번 이름. 이 브라우저에 기억해 둔다. */
const KEY = "duty_name";
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function read() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function write(v: string) {
  try {
    localStorage.setItem(KEY, v);
  } catch {}
  listeners.forEach((l) => l());
}

/** 당번 이름과, 그 이름이 꼭 필요한지(최고관리자가 아니면 필요) */
export function useDutyName() {
  const { profile } = useAuth();
  const name = useSyncExternalStore(subscribe, read, () => "");
  return { name: name.trim(), needed: profile?.role !== "admin" };
}

export function DutyNameField() {
  const { needed } = useDutyName();
  const value = useSyncExternalStore(subscribe, read, () => "");
  if (!needed) return null;
  return (
    <label className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm">
      <span className="font-semibold">오늘 당번</span>
      <input
        className="input w-40"
        value={value}
        onChange={(e) => write(e.target.value)}
        placeholder="이름"
        maxLength={20}
      />
      <span className="text-xs text-neutral-500">처리 기록에 이 이름이 남아요.</span>
    </label>
  );
}
