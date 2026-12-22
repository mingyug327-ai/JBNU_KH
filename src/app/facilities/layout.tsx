import type { Metadata } from "next";
import { SERVICES } from "@/lib/menu";

export const metadata: Metadata = { title: SERVICES.find((m) => m.href === "/facilities")?.label };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
