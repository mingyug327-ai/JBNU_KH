import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";
import { SERVICES } from "@/lib/menu";

const menu = SERVICES.find((m) => m.href === "/facilities")!;

export const metadata: Metadata = { title: menu.label };

export default function Page() {
  return <ComingSoon title={menu.label} desc={menu.desc} />;
}
