/** 전통 문양(사방 회문)을 본뜬 제목 아이콘 */
export function KnotIcon({ className = "h-6 w-6" }: { className?: string }) {
  const q = "M11 11 H3.5 V3.5 H9.5 V8 H6 V5.8";
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" className={className} aria-hidden>
      <path d={q} />
      <path d={q} transform="matrix(-1 0 0 1 24 0)" />
      <path d={q} transform="matrix(1 0 0 -1 0 24)" />
      <path d={q} transform="matrix(-1 0 0 -1 24 24)" />
    </svg>
  );
}
