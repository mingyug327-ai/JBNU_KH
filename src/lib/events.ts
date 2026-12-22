import type { FileRef } from "@/lib/content";

export type EventKind = "academic" | "event";

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  academic: "학사일정",
  event: "행사",
};

/** 학사일정·행사. 행사는 신청을 받을 수 있다. */
export interface CalEvent {
  id: string;
  kind: EventKind;
  title: string;
  description: string;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD (하루짜리면 startDate와 같음) */
  endDate: string;
  /** 예: 18:00~21:00 (자유 입력) */
  time: string;
  place: string;
  image: FileRef | null;
  /** 신청 받기 */
  regEnabled: boolean;
  /** 정원. 0이면 제한 없음 */
  capacity: number;
  /** YYYY-MM-DD, 이 날까지 신청·취소 가능 (비우면 행사 시작 전날까지) */
  regDeadline: string;
  /** 신청할 때 추가로 묻는 질문 (최대 5개) */
  questions: string[];
  /** 현재 신청 인원 (서버가 관리) */
  registered?: number;
  createdAt: number;
  updatedAt: number;
}

/** registrations/{eventId}_{uid} */
export interface Registration {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  uid: string;
  name: string;
  studentId: string;
  department: string;
  answers: string[];
  createdAt: number;
}

export function regId(eventId: string, uid: string) {
  return `${eventId}_${uid}`;
}

/** 신청 마감일 (비우면 시작 전날) */
export function deadlineOf(e: Pick<CalEvent, "regDeadline" | "startDate">): string {
  if (e.regDeadline) return e.regDeadline;
  const d = new Date(`${e.startDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export type RegState = "none" | "open" | "full" | "closed";

export function regState(e: CalEvent, today: string): RegState {
  if (e.kind !== "event" || !e.regEnabled) return "none";
  if (today > deadlineOf(e)) return "closed";
  if (e.capacity > 0 && (e.registered ?? 0) >= e.capacity) return "full";
  return "open";
}
