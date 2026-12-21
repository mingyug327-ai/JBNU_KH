import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: { href: string; label: string } | null;
}) {
  return (
    <div className="flex items-end justify-between gap-4 pb-6 pt-10">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {desc && <p className="mt-1 text-sm text-neutral-600">{desc}</p>}
      </div>
      {action && (
        <Link href={action.href} className="btn-primary shrink-0">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">{children}</p>
  );
}

export function Loading() {
  return <p className="py-16 text-center text-sm text-neutral-500">불러오는 중…</p>;
}
