export interface MenuItem {
  href: string;
  label: string;
  desc: string;
  /** 로그인 없이 볼 수 있는 메뉴 */
  public: boolean;
  /** 아직 개발 전인 메뉴 */
  ready: boolean;
}

export const SERVICES: MenuItem[] = [
  { href: "/notices", label: "공지", desc: "학생회 소식과 중요 공지", public: true, ready: false },
  { href: "/calendar", label: "학사일정·행사", desc: "달력에서 일정 확인, 행사 신청", public: true, ready: false },
  { href: "/rental", label: "복지물품 대여", desc: "우산·충전기 등 물품 대여 신청", public: false, ready: false },
  { href: "/facilities", label: "시설예약", desc: "빈 시간 확인 후 바로 예약", public: false, ready: false },
  { href: "/lost", label: "분실물", desc: "습득물 조회와 분실 신고", public: true, ready: false },
  { href: "/ledger", label: "회계내역", desc: "학생회비 수입·지출 공개", public: true, ready: false },
  { href: "/partners", label: "제휴·홍보", desc: "제휴 업체 혜택과 기업 홍보물", public: true, ready: false },
];
