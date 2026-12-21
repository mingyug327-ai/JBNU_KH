import Image from "next/image";
import Link from "next/link";
import { HomeNotices } from "@/components/HomeNotices";
import { SERVICES } from "@/lib/menu";

export default function Home() {
  return (
    <div className="-mx-4">
      <section className="paper border-b border-neutral-200 px-4 pb-12 pt-10 md:pb-16 md:pt-14">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 md:flex-row md:justify-between">
          <div className="order-2 text-center md:order-1 md:text-left">
            <p className="text-sm font-semibold tracking-widest text-neutral-500">전북대학교 경상대학 제59대 학생회</p>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight md:text-4xl">
              경대인의 색을
              <br />
              백으로
            </h1>
            <p className="mt-4 text-[15px] text-neutral-600">
              물품 대여부터 시설예약, 회계 공개까지
              <br className="md:hidden" /> 학생회 서비스를 한곳에서.
            </p>
          </div>
          <Image
            src="/brand/slogan-black.png"
            alt="백 — 경대인의 색을 백으로"
            width={880}
            height={788}
            priority
            className="order-1 h-auto w-56 md:order-2 md:w-80"
          />
        </div>
      </section>

      <HomeNotices />

      <section className="mx-auto max-w-5xl px-4 py-10">
        <h2 className="text-lg font-bold">학생회 서비스</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {SERVICES.map((m) => (
            <li key={m.href}>
              <Link
                href={m.href}
                className="flex h-full flex-col justify-between rounded-lg border border-neutral-200 p-4 transition hover:border-black"
              >
                <span className="text-[15px] font-bold">
                  {m.label}
                  {!m.ready && <span className="ml-1.5 align-middle text-[10px] font-normal text-neutral-400">준비 중</span>}
                </span>
                <span className="mt-2 text-xs leading-relaxed text-neutral-500">{m.desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
