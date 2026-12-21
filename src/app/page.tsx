import Image from "next/image";
import Link from "next/link";
import { HomeNotices } from "@/components/HomeNotices";
import { SectionTitle } from "@/components/SectionTitle";
import { SERVICES } from "@/lib/menu";

export default function Home() {
  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2">
      <section className="paper relative overflow-hidden border-b border-neutral-200 px-4 pb-14 pt-8 md:pb-20 md:pt-12">
        {/* 처마: 오른쪽 위 */}
        <Image
          src="/brand/eave.png"
          alt=""
          width={532}
          height={701}
          priority
          className="pointer-events-none absolute -right-6 top-0 h-auto w-44 select-none md:right-0 md:w-80"
        />
        {/* 매화: 왼쪽 아래 */}
        <Image
          src="/brand/blossom.png"
          alt=""
          width={407}
          height={664}
          className="pointer-events-none absolute -left-4 bottom-0 h-auto w-32 select-none md:left-0 md:w-56"
        />

        <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
          <Image
            src="/brand/slogan-black.png"
            alt="백 — 경대인의 색을 백으로"
            width={880}
            height={788}
            priority
            className="-ml-10 h-auto w-60 md:w-80"
          />
          <p className="mt-6 text-sm font-medium tracking-wide text-neutral-500 md:text-base">
            전북대학교 제59대 백 경상대학 학생회
          </p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight md:text-5xl">
            경대인의 색을
            <br />
            백으로
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-neutral-600 md:text-base">
            물품 대여부터 시설예약, 회계 공개까지
            <br />
            학생회 서비스를 한곳에서.
          </p>
          <span className="mt-8 h-px w-24 bg-neutral-300" />
        </div>
      </section>

      <HomeNotices />

      <section className="mx-auto max-w-5xl px-4 py-10">
        <SectionTitle>학생회 서비스</SectionTitle>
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
