import "server-only";

import {
  CONTENT_COLLECTIONS,
  semesterOf,
  type ContentCollection,
  type FileRef,
} from "@/lib/content";
import { HttpError } from "@/lib/server/session";

export function asCollection(v: string): ContentCollection {
  if (!(v in CONTENT_COLLECTIONS)) throw new HttpError(404, "없는 메뉴예요.");
  return v as ContentCollection;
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
