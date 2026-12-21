export function ComingSoon({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="py-16">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-neutral-600">{desc}</p>
      <p className="mt-10 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
        준비 중이에요. 12월 27일에 열려요.
      </p>
    </div>
  );
}
