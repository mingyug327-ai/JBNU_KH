import type { FileRef } from "@/lib/content";

/* ───────── 시간 (모두 한국 시간 기준) ───────── */

const KST = 9 * 3600_000;

export interface KstParts {
  /** YYYY-MM-DD */
  date: string;
  /** 0 = 일요일 … 6 = 토요일 */
  weekday: number;
  /** 자정부터 지난 분 */
  minutes: number;
}

export function kstParts(ms: number): KstParts {
  const d = new Date(ms + KST);
  return {
    date: d.toISOString().slice(0, 10),
    weekday: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];

export function dateLabel(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}(${WEEKDAY[weekdayOf(date)]})`;
}

export function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export function timeLabel(ms: number): string {
  const p = kstParts(ms);
  return `${dateLabel(p.date)} ${hhmm(p.minutes)}`;
}

/* ───────── 학생회실 운영시간 ───────── */

/** 신청 후 학생회실에 와야 하는 시간 */
export const HOLD_MINUTES = 10;
export const HOLD_MS = HOLD_MINUTES * 60_000;

/** 운영: 월~금 09:00~18:00, 13:00~14:00 휴게. 신청은 운영 종료 10분 전까지. */
const OPEN_WINDOWS: [number, number][] = [
  [9 * 60, 13 * 60 - HOLD_MINUTES],
  [14 * 60, 18 * 60 - HOLD_MINUTES],
];

export const OFFICE_HOURS_TEXT = "월~금 09:00~18:00 (13:00~14:00 휴게)";

/** 지금 대여 신청을 받을 수 있는지. 못 받으면 이유를 돌려준다. */
export function rentalWindow(ms: number): { open: true } | { open: false; reason: string } {
  const { weekday, minutes } = kstParts(ms);
  if (weekday === 0 || weekday === 6) return { open: false, reason: "주말에는 학생회실이 닫혀 있어 신청할 수 없어요." };
  if (OPEN_WINDOWS.some(([s, e]) => minutes >= s && minutes < e)) return { open: true };
  if (minutes >= 13 * 60 - HOLD_MINUTES && minutes < 14 * 60) {
    return { open: false, reason: "점심 휴게(13:00~14:00) 전후에는 신청할 수 없어요. 14:00부터 다시 받아요." };
  }
  return { open: false, reason: `대여 신청은 학생회실 운영시간에만, 마감 10분 전까지 받아요. 운영: ${OFFICE_HOURS_TEXT}` };
}

/* ───────── 복지물품 대여 ───────── */

export interface Item {
  id: string;
  name: string;
  description: string;
  /** 전체 수량 */
  stock: number;
  /** 대여 기간(일). 0이면 당일 반납 */
  loanDays: number;
  image: FileRef | null;
  /** 목록에 보이는지 */
  visible: boolean;
  /** rentalId → 홀드 만료 시각(ms). 0이면 대여 중 */
  holds?: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}

/** 지금 빌릴 수 있는 수량 (만료된 홀드는 빼고 센다) */
export function availableCount(item: Pick<Item, "stock" | "holds">, now: number): number {
  const used = Object.values(item.holds ?? {}).filter((exp) => exp === 0 || exp > now).length;
  return Math.max(0, item.stock - used);
}

export type RentalStatus = "held" | "out" | "returned" | "cancelled" | "expired";

export interface Rental {
  id: string;
  itemId: string;
  itemName: string;
  uid: string;
  userName: string;
  studentId: string;
  department: string;
  status: RentalStatus;
  createdAt: number;
  /** 홀드 만료 시각 */
  expiresAt: number;
  approvedAt?: number;
  approvedBy?: string;
  /** YYYY-MM-DD, 이 날까지 반납 */
  dueDate?: string;
  returnedAt?: number;
  returnedBy?: string;
  cancelledAt?: number;
  cancelReason?: string;
}

/** 화면에 보일 실제 상태 (만료된 홀드는 expired로) */
export function rentalState(r: Rental, now: number): RentalStatus {
  if (r.status === "held" && r.expiresAt <= now) return "expired";
  return r.status;
}

export const RENTAL_STATUS_LABEL: Record<RentalStatus, string> = {
  held: "방문 대기",
  out: "대여 중",
  returned: "반납 완료",
  cancelled: "취소",
  expired: "시간 초과로 취소",
};

/** 한 사람이 동시에 빌릴 수 있는 물품 수 (대기 포함) */
export const MAX_ACTIVE_RENTALS = 3;

/* ───────── 시설예약 ───────── */

export interface Facility {
  id: string;
  name: string;
  description: string;
  location: string;
  image: FileRef | null;
  /** 예약 가능 시작·끝 (분) */
  openMin: number;
  closeMin: number;
  /** 한 번에 예약할 수 있는 최대 시간 (분) */
  maxMin: number;
  weekdaysOnly: boolean;
  visible: boolean;
  createdAt: number;
  updatedAt: number;
}

/** 예약 단위 */
export const SLOT_MIN = 30;
/** 오늘부터 며칠 뒤까지 예약할 수 있는지 */
export const BOOK_AHEAD_DAYS = 14;

/** facilities/{id}/days/{date} 문서: 공개용 예약 현황(개인정보 없음) */
export interface FacilityDay {
  id: string;
  slots?: Record<string, { s: number; e: number }>;
}

export type ReservationStatus = "confirmed" | "cancelled" | "noshow";

export interface Reservation {
  id: string;
  facilityId: string;
  facilityName: string;
  date: string;
  startMin: number;
  endMin: number;
  uid: string;
  userName: string;
  studentId: string;
  purpose: string;
  headcount: number;
  status: ReservationStatus;
  createdAt: number;
  cancelledAt?: number;
}

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  confirmed: "확정",
  cancelled: "취소",
  noshow: "노쇼",
};

/* ───────── 분실물 ───────── */

export type LostStatus = "keeping" | "returned";

export interface LostItem {
  id: string;
  title: string;
  place: string;
  /** YYYY-MM-DD */
  foundDate: string;
  description: string;
  image: FileRef | null;
  status: LostStatus;
  createdAt: number;
  updatedAt: number;
}

export const LOST_STATUS_LABEL: Record<LostStatus, string> = {
  keeping: "보관 중",
  returned: "주인 찾음",
};
