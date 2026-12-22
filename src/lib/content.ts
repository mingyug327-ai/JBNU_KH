import type { PermissionKey } from "@/lib/types";

/** Vercel Blob에 올린 파일 */
export interface FileRef {
  name: string;
  url: string;
  size: number;
  contentType: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  /** 상단 고정 + 메인 화면 노출 */
  pinned: boolean;
  attachments: FileRef[];
  authorUid: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export type PartnerKind = "partner" | "promo";

export interface Partner {
  id: string;
  /** partner: 제휴 업체, promo: 기업 홍보물(채용·공모전·대외활동 등) */
  kind: PartnerKind;
  name: string;
  category: string;
  /** 혜택(제휴 업체) 또는 내용(홍보물) */
  content: string;
  image: FileRef | null;
  link: string;
  location: string;
  /** YYYY-MM-DD, 비우면 바로 게시 */
  startDate: string;
  /** YYYY-MM-DD, 비우면 계속 게시 */
  endDate: string;
  authorUid: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export type LedgerType = "income" | "expense";

export interface LedgerEntry {
  id: string;
  /** 예: 2026-2 (2026년 2학기) */
  semester: string;
  /** YYYY-MM-DD */
  date: string;
  type: LedgerType;
  category: string;
  description: string;
  /** 원 단위 정수 */
  amount: number;
  receipts: FileRef[];
  authorUid: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
  /** 등록 후 고친 횟수 (이력은 ledger/{id}/history) */
  revisions: number;
}

export interface LedgerRevision {
  id: string;
  at: number;
  byName: string;
  reason: string;
  before: Omit<LedgerEntry, "id" | "revisions">;
}

/**
 * 서버 API(/api/content/…)로 쓰는 메뉴. perm 권한(또는 최고관리자)이 있어야 쓸 수 있고,
 * adminOnly면 최고관리자만 쓸 수 있다.
 */
export const CONTENT_COLLECTIONS = {
  notices: { perm: "promo", label: "공지", adminOnly: false },
  partners: { perm: "external", label: "제휴·홍보", adminOnly: false },
  ledger: { perm: "finance", label: "회계내역", adminOnly: false },
  lost: { perm: "welfare", label: "분실물", adminOnly: false },
  items: { perm: "welfare", label: "복지물품", adminOnly: true },
  facilities: { perm: "welfare", label: "시설", adminOnly: true },
  events: { perm: "event", label: "학사일정·행사", adminOnly: false },
} as const satisfies Record<string, { perm: PermissionKey; label: string; adminOnly: boolean }>;

export type ContentCollection = keyof typeof CONTENT_COLLECTIONS;

export const PARTNER_KIND_LABEL: Record<PartnerKind, string> = {
  partner: "제휴 업체",
  promo: "기업 홍보물",
};

export const LEDGER_CATEGORIES = {
  income: ["학생회비", "학교 지원금", "후원·협찬", "행사 수익", "이자", "기타 수입"],
  expense: ["행사", "복지물품", "운영비", "홍보", "식비·간식", "인쇄", "기타 지출"],
} as const;

/** 한국 시간 기준 오늘 날짜 YYYY-MM-DD */
export function todayKST(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 오늘 게시 중인지 (시작일 이후, 종료일 이전) */
export function isLive(p: Pick<Partner, "startDate" | "endDate">, today = todayKST()): boolean {
  if (p.startDate && p.startDate > today) return false;
  if (p.endDate && p.endDate < today) return false;
  return true;
}

/** 날짜로 학기 추정: 3~8월 1학기, 9~2월 2학기(1·2월은 전년도 2학기) */
export function semesterOf(date: string): string {
  const [y, m] = date.split("-").map(Number);
  if (!y || !m) return "";
  if (m >= 3 && m <= 8) return `${y}-1`;
  return m >= 9 ? `${y}-2` : `${y - 1}-2`;
}

export function semesterLabel(s: string): string {
  const [y, t] = s.split("-");
  return y && t ? `${y}년 ${t}학기` : s;
}

export function won(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}

export function formatDate(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  return d.toISOString().slice(0, 10).replace(/-/g, ".");
}
