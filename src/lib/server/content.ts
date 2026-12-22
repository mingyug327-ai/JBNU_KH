import "server-only";

import {
  CONTENT_COLLECTIONS,
  semesterOf,
  type ContentCollection,
  type FileRef,
} from "@/lib/content";
import { HttpError, requireAdmin, requirePermission, type Caller } from "@/lib/server/session";

export function asCollection(v: string): ContentCollection {
  if (!(v in CONTENT_COLLECTIONS)) throw new HttpError(404, "없는 메뉴예요.");
  return v as ContentCollection;
}

/** 메뉴별 쓰기 권한 확인 */
export function requireContentPerm(caller: Caller, col: ContentCollection) {
  const c = CONTENT_COLLECTIONS[col];
  if (c.adminOnly) requireAdmin(caller);
  else requirePermission(caller, c.perm);
}

function int(v: unknown, field: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${field}은(는) ${min}~${max} 사이 숫자로 넣어 주세요.`);
  return n;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function str(v: unknown, field: string, { max = 200, required = true } = {}): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new HttpError(400, `${field}을(를) 입력해 주세요.`);
  if (s.length > max) throw new HttpError(400, `${field}은(는) ${max}자까지 쓸 수 있어요.`);
  return s;
}

function date(v: unknown, field: string, required: boolean): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s && !required) return "";
  if (!DATE.test(s) || Number.isNaN(Date.parse(s))) throw new HttpError(400, `${field}을(를) 확인해 주세요.`);
  return s;
}

function isBlobUrl(u: string): boolean {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && url.hostname.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
}

function files(v: unknown, max: number): FileRef[] {
  if (v == null) return [];
  if (!Array.isArray(v)) throw new HttpError(400, "첨부파일 형식이 잘못됐어요.");
  if (v.length > max) throw new HttpError(400, `첨부파일은 ${max}개까지예요.`);
  return v.map((f) => {
    const r = (f ?? {}) as Record<string, unknown>;
    const url = String(r.url ?? "");
    if (!isBlobUrl(url)) throw new HttpError(400, "첨부파일 주소가 잘못됐어요.");
    return {
      name: String(r.name ?? "파일").slice(0, 120),
      url,
      size: Number(r.size) || 0,
      contentType: String(r.contentType ?? "").slice(0, 100),
    };
  });
}

function link(v: unknown): string {
  const s = str(v, "링크", { max: 500, required: false });
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new HttpError(400, "링크는 http(s)://로 시작하는 주소로 넣어 주세요.");
  }
}

/** 컬렉션별로 사용자가 바꿀 수 있는 필드만 골라 검증한다. */
export function validate(col: ContentCollection, b: Record<string, unknown>): Record<string, unknown> {
  switch (col) {
    case "notices":
      return {
        title: str(b.title, "제목", { max: 100 }),
        body: str(b.body, "본문", { max: 20000 }),
        pinned: b.pinned === true,
        attachments: files(b.attachments, 10),
      };
    case "partners": {
      const kind = b.kind === "promo" ? "promo" : "partner";
      const startDate = date(b.startDate, "게시 시작일", false);
      const endDate = date(b.endDate, "게시 종료일", false);
      if (startDate && endDate && endDate < startDate) throw new HttpError(400, "종료일이 시작일보다 빨라요.");
      const image = files(b.image ? [b.image] : [], 1)[0] ?? null;
      return {
        kind,
        name: str(b.name, kind === "partner" ? "업체 이름" : "제목", { max: 80 }),
        category: str(b.category, "분류", { max: 30, required: false }),
        content: str(b.content, kind === "partner" ? "혜택" : "내용", { max: 5000 }),
        image,
        link: link(b.link),
        location: str(b.location, "위치", { max: 200, required: false }),
        startDate,
        endDate,
      };
    }
    case "lost":
      return {
        title: str(b.title, "물건 이름", { max: 60 }),
        place: str(b.place, "습득 장소", { max: 100, required: false }),
        foundDate: date(b.foundDate, "습득일", true),
        description: str(b.description, "설명", { max: 1000, required: false }),
        image: files(b.image ? [b.image] : [], 1)[0] ?? null,
        status: b.status === "returned" ? "returned" : "keeping",
      };
    case "items":
      return {
        name: str(b.name, "물품 이름", { max: 40 }),
        description: str(b.description, "설명", { max: 500, required: false }),
        stock: int(b.stock, "수량", 0, 999),
        loanDays: int(b.loanDays, "대여 기간", 0, 30),
        image: files(b.image ? [b.image] : [], 1)[0] ?? null,
        visible: b.visible !== false,
      };
    case "facilities": {
      const openMin = int(b.openMin, "시작 시간", 0, 24 * 60);
      const closeMin = int(b.closeMin, "끝 시간", 0, 24 * 60);
      if (openMin % 30 || closeMin % 30) throw new HttpError(400, "시간은 30분 단위로 넣어 주세요.");
      if (closeMin <= openMin) throw new HttpError(400, "끝 시간이 시작 시간보다 늦어야 해요.");
      const maxMin = int(b.maxMin, "최대 이용 시간", 30, 24 * 60);
      if (maxMin % 30) throw new HttpError(400, "최대 이용 시간은 30분 단위로 넣어 주세요.");
      return {
        name: str(b.name, "시설 이름", { max: 40 }),
        description: str(b.description, "설명", { max: 1000, required: false }),
        location: str(b.location, "위치", { max: 100, required: false }),
        image: files(b.image ? [b.image] : [], 1)[0] ?? null,
        openMin,
        closeMin,
        maxMin,
        weekdaysOnly: b.weekdaysOnly === true,
        visible: b.visible !== false,
      };
    }
    case "events": {
      const kind = b.kind === "academic" ? "academic" : "event";
      const startDate = date(b.startDate, "시작일", true);
      const endDate = date(b.endDate, "종료일", false) || startDate;
      if (endDate < startDate) throw new HttpError(400, "종료일이 시작일보다 빨라요.");
      const regEnabled = kind === "event" && b.regEnabled === true;
      const regDeadline = regEnabled ? date(b.regDeadline, "신청 마감일", false) : "";
      const questions = Array.isArray(b.questions)
        ? b.questions.map((q) => (typeof q === "string" ? q.trim().slice(0, 100) : "")).filter(Boolean)
        : [];
      if (questions.length > 5) throw new HttpError(400, "질문은 5개까지 넣을 수 있어요.");
      return {
        kind,
        title: str(b.title, "제목", { max: 80 }),
        description: str(b.description, "내용", { max: 5000, required: false }),
        startDate,
        endDate,
        time: str(b.time, "시간", { max: 40, required: false }),
        place: str(b.place, "장소", { max: 100, required: false }),
        image: files(b.image ? [b.image] : [], 1)[0] ?? null,
        regEnabled,
        capacity: regEnabled ? int(b.capacity ?? 0, "정원", 0, 10000) : 0,
        regDeadline,
        questions: regEnabled ? questions : [],
      };
    }
    case "ledger": {
      const type = b.type === "income" ? "income" : b.type === "expense" ? "expense" : null;
      if (!type) throw new HttpError(400, "수입/지출을 골라 주세요.");
      const d = date(b.date, "날짜", true);
      const amount = Number(b.amount);
      if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000) {
        throw new HttpError(400, "금액은 1원 이상 정수로 넣어 주세요.");
      }
      const category = str(b.category, "항목", { max: 30 });
      const semester = str(b.semester, "학기", { max: 10, required: false }) || semesterOf(d);
      if (!/^\d{4}-[12]$/.test(semester)) throw new HttpError(400, "학기를 확인해 주세요.");
      return {
        type,
        date: d,
        semester,
        category,
        description: str(b.description, "내용", { max: 300 }),
        amount,
        receipts: files(b.receipts, 10),
      };
    }
  }
}
