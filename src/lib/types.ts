/** 집행부 권한: 부서 이름이 아니라 메뉴 묶음 단위로 체크한다. */
export const PERMISSIONS = {
  welfare: { label: "복지", desc: "복지물품 대여(물품 관리·수령·반납), 시설예약(시설 관리·현황), 분실물, 재학 확인" },
  promo: { label: "홍보", desc: "제휴·홍보, 공지" },
  finance: { label: "사무", desc: "회계내역" },
  event: { label: "행사", desc: "학사일정·행사 달력, 행사 신청 양식과 명단" },
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];
export type Permissions = Partial<Record<PermissionKey, boolean>>;

export type Role = "student" | "staff" | "admin";

export interface UserProfile {
  uid: string;
  name: string;
  studentId: string;
  department: string;
  /** 휴대폰 번호(숫자만, 예: 01012345678). 예전 가입자는 없을 수 있다. */
  phone?: string;
  email: string | null;
  provider: "google" | "kakao";
  role: Role;
  permissions: Permissions;
  /** 학생회 명단과 대조됐거나 현장에서 학생증을 확인한 경우 true */
  verified: boolean;
  verifiedBy: "roster" | "manual" | null;
  /** 연체 등으로 대여가 정지된 상태 */
  suspended: boolean;
  /** 시설예약 노쇼 횟수 */
  noShowCount?: number;
  createdAt: number;
  updatedAt: number;
}

/** 학과 입력칸의 추천 목록. 정확한 학과명은 학생회 확인 후 고친다. */
export const DEPARTMENT_SUGGESTIONS = [
  "경영학과",
  "경제학부",
  "무역학과",
  "회계학과",
];

/** 학번은 숫자 9자리(예: 202612345)를 기본으로 하되, 6~10자리 숫자를 허용한다. */
export const STUDENT_ID_PATTERN = /^\d{6,10}$/;

export function normalizeStudentId(v: unknown): string {
  return String(v ?? "").replace(/[^0-9]/g, "");
}

/** 휴대폰 번호: 010으로 시작하는 숫자 10~11자리 */
export const PHONE_PATTERN = /^01[016789]\d{7,8}$/;

export function normalizePhone(v: unknown): string {
  return String(v ?? "").replace(/[^0-9]/g, "");
}

/** 01012345678 → 010-1234-5678 */
export function formatPhone(v: string | undefined | null): string {
  const d = normalizePhone(v);
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return d;
}

export function normalizeName(v: unknown): string {
  return String(v ?? "").replace(/\s+/g, "").trim();
}

export function roleFor(perms: Permissions, current: Role): Role {
  if (current === "admin") return "admin";
  return PERMISSION_KEYS.some((k) => perms[k]) ? "staff" : "student";
}
