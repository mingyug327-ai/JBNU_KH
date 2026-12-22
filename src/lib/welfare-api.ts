"use client";

import { apiFetch } from "@/lib/auth/AuthProvider";

const post = <T = { ok: true }>(url: string, body: unknown) =>
  apiFetch<T>(url, { method: "POST", body: JSON.stringify(body) });

export function requestRental(itemId: string) {
  return post<{ id: string; expiresAt: number }>("/api/rentals", { itemId });
}

export function rentalAction(
  id: string,
  action: "cancel" | "approve" | "reject" | "return",
  extra: { dutyName?: string; verify?: boolean; reason?: string } = {},
) {
  return post(`/api/rentals/${encodeURIComponent(id)}`, { action, ...extra });
}

export function createReservation(data: {
  facilityId: string;
  date: string;
  startMin: number;
  endMin: number;
  purpose: string;
  headcount: number;
}) {
  return post<{ id: string }>("/api/reservations", data);
}

export function reservationAction(id: string, action: "cancel" | "noshow", extra: { dutyName?: string } = {}) {
  return post(`/api/reservations/${encodeURIComponent(id)}`, { action, ...extra });
}

export function registerEvent(eventId: string, answers: string[]) {
  return post(`/api/events/${encodeURIComponent(eventId)}/register`, { answers });
}

export function unregisterEvent(eventId: string, uid?: string) {
  const q = uid ? `?uid=${encodeURIComponent(uid)}` : "";
  return apiFetch(`/api/events/${encodeURIComponent(eventId)}/register${q}`, { method: "DELETE" });
}
