"use client";

import { Menu } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { AppointmentMenu } from "@/components/shared/appointment-menu";
import { HOME_COPY, HOME_NAVIGATION } from "@/config/homepage";
import { SITE } from "@/config/site";

const container = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10";

export function PublicNavbar({ pathname }: { pathname: string }) {
  const mobileMenu = useRef<HTMLDetailsElement>(null);

  function closeMobileMenu() {
    mobileMenu.current?.removeAttribute("open");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#060E1A]/85 backdrop-blur-2xl [@media(display-mode:standalone)]:hidden [@media(display-mode:minimal-ui)]:hidden [@media(display-mode:fullscreen)]:hidden">
      <div
        className={`${container} flex h-20 items-center justify-between gap-2 sm:gap-4`}
      >
        <Link
          href="/"
          aria-label={`${SITE.name}, inicio`}
          onClick={closeMobileMenu}
          className="group flex min-w-0 items-center gap-2 sm:gap-3"
        >
          <div className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/20 via-blue-600/10 to-transparent border border-sky-400/30 shadow-inner group-hover:border-sky-400 transition-all sm:size-11">
            <Image
              src="/brun-pwa-icon.svg"
              width={32}
              height={32}
              alt=""
              priority
              className="size-7 rounded-xl"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-black tracking-tight text-white group-hover:text-sky-300 transition-colors">
              {SITE.name}
            </span>
            <span className="text-[10px] font-mono font-bold tracking-widest text-sky-400 uppercase">
              Cochabamba
            </span>
          </div>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.02] p-1.5 lg:flex backdrop-blur-md"
        >
          {HOME_NAVIGATION.map((item) => (
            <Link
              key={item.href}
              href={item.href === "#contacto" ? "/#contacto" : item.href}
              aria-current={item.href === pathname ? "page" : undefined}
              className="whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold uppercase tracking-wider text-slate-300 transition-all hover:bg-white/10 hover:text-white xl:px-5"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <AppointmentMenu />

          <details ref={mobileMenu} className="group relative lg:hidden">
            <summary
              aria-label={HOME_COPY.menuOpen}
              className="grid size-11 cursor-pointer list-none place-items-center rounded-xl border border-white/15 bg-white/[0.04] text-white [&::-webkit-details-marker]:hidden"
            >
              <Menu aria-hidden="true" className="size-5 group-open:hidden" />
              <span
                className="hidden text-xl font-bold leading-none group-open:inline"
                aria-hidden="true"
              >
                ×
              </span>
            </summary>
            <nav
              aria-label="Navegación móvil"
              className="absolute right-0 top-14 z-50 max-h-[calc(100dvh-5rem)] w-[min(16rem,calc(100vw-2.5rem))] overflow-y-auto rounded-2xl border border-white/15 bg-[#0D1627]/95 p-3 shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex flex-col gap-1">
                {HOME_NAVIGATION.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href === "#contacto" ? "/#contacto" : item.href}
                    aria-current={item.href === pathname ? "page" : undefined}
                    onClick={closeMobileMenu}
                    className="flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
