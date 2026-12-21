import type { ReactNode } from "react";
import { KnotIcon } from "@/components/KnotIcon";

/** 전통 문양 아이콘이 붙은 섹션 제목 */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-lg font-bold">
      <KnotIcon className="h-6 w-6 text-neutral-700" />
      {children}
    </h2>
  );
}
