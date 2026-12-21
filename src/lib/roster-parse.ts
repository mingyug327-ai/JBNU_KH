import { normalizeStudentId, STUDENT_ID_PATTERN } from "@/lib/types";

export interface RosterRow {
  studentId: string;
  name: string;
}

export interface ParsedRoster {
  rows: RosterRow[];
  skipped: number;
  /** 어떤 열을 학번·이름으로 읽었는지 */
  columns: { studentId: string; name: string };
}

type Cell = string | number | boolean | Date | null | undefined;

/** 엑셀(.xlsx) 또는 CSV 파일에서 학번·이름 열을 찾아 읽는다. */
export async function parseRosterFile(file: File): Promise<ParsedRoster> {
  const lower = file.name.toLowerCase();
  let table: Cell[][];
  if (lower.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    table = (await readSheet(file)) as Cell[][];
  } else if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    table = parseCsv(decode(await file.arrayBuffer()));
  } else {
    throw new Error("엑셀(.xlsx) 또는 CSV 파일만 올릴 수 있어요. .xls 파일은 엑셀에서 .xlsx로 다시 저장해 주세요.");
  }
  return extract(table);
}

/** 한국어 엑셀이 저장한 CSV는 EUC-KR(CP949)인 경우가 많다. */
function decode(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("euc-kr").decode(buf);
  }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

const ID_HEADERS = ["학번", "studentid", "student id", "id"];
const NAME_HEADERS = ["이름", "성명", "name", "학생명"];

function cellText(c: Cell): string {
  if (c == null) return "";
  if (c instanceof Date) return "";
  return String(c).trim();
}

function extract(table: Cell[][]): ParsedRoster {
  const text = table.map((r) => r.map(cellText)).filter((r) => r.some(Boolean));
  if (!text.length) throw new Error("파일이 비어 있어요.");

  // 1) 위쪽 10줄 안에서 '학번'·'이름' 머리글 찾기
  let headerRow = -1;
  let idCol = -1;
  let nameCol = -1;
  for (let r = 0; r < Math.min(10, text.length); r++) {
    const cells = text[r].map((c) => c.toLowerCase().replace(/\s/g, ""));
    const i = cells.findIndex((c) => ID_HEADERS.some((h) => c === h.replace(/\s/g, "")));
    const n = cells.findIndex((c) => NAME_HEADERS.includes(c));
    if (i >= 0 && n >= 0) {
      headerRow = r;
      idCol = i;
      nameCol = n;
      break;
    }
  }

  // 2) 머리글이 없으면 숫자 열을 학번, 그 옆 글자 열을 이름으로 추정
  if (headerRow < 0) {
    const width = Math.max(...text.map((r) => r.length));
    const score = (col: number, test: (v: string) => boolean) =>
      text.filter((r) => test(r[col] ?? "")).length / text.length;
    for (let c = 0; c < width; c++) {
      if (score(c, (v) => STUDENT_ID_PATTERN.test(normalizeStudentId(v)) && /^\d[\d-\s]*$/.test(v)) > 0.6) {
        idCol = c;
        break;
      }
    }
    for (let c = 0; c < width; c++) {
      if (c !== idCol && score(c, (v) => /^[가-힣a-zA-Z\s]{2,20}$/.test(v)) > 0.6) {
        nameCol = c;
        break;
      }
    }
    if (idCol < 0 || nameCol < 0) {
      throw new Error("학번·이름 열을 찾지 못했어요. 첫 줄에 '학번', '이름' 머리글을 넣어 주세요.");
    }
  }

  const rows: RosterRow[] = [];
  let skipped = 0;
  for (const r of text.slice(headerRow + 1)) {
    const studentId = normalizeStudentId(r[idCol]);
    const name = (r[nameCol] ?? "").trim();
    if (STUDENT_ID_PATTERN.test(studentId) && name) rows.push({ studentId, name });
    else skipped++;
  }
  const label = (c: number) => (headerRow >= 0 ? text[headerRow][c] : `${c + 1}번째 열`);
  return { rows, skipped, columns: { studentId: label(idCol), name: label(nameCol) } };
}
