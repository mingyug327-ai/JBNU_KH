"use client";

import { useSyncExternalStore } from "react";

/* 현재 시각을 1초마다 갱신해 나눠 쓴다. 서버 렌더링 중에는 0(아직 모름)을 돌려준다. */
let current = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  if (!current) current = Date.now();
  return current;
}

/** 현재 시각(ms). 0이면 아직 브라우저에서 시간을 못 읽은 상태. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
