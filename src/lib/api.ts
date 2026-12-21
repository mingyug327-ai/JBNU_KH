"use client";

import { apiFetch } from "@/lib/auth/AuthProvider";
import type { ContentCollection } from "@/lib/content";

export function createContent(col: ContentCollection, data: unknown) {
  return apiFetch<{ id: string }>(`/api/content/${col}`, { method: "POST", body: JSON.stringify(data) });
}

export function updateContent(col: ContentCollection, id: string, data: unknown) {
  return apiFetch(`/api/content/${col}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) });
}

export function deleteContent(col: ContentCollection, id: string) {
  return apiFetch(`/api/content/${col}/${encodeURIComponent(id)}`, { method: "DELETE" });
}
