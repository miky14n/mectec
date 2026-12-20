"use client";

import { Menu } from "@base-ui/react/menu";
import { CalendarDays, ChevronDown, MessageCircle } from "lucide-react";
import Link from "next/link";
import { whatsappLink } from "@/config/site";

const itemClass = "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-slate-100 outline-none data-highlighted:bg-white/10";

export function AppointmentMenu() {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 px-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 sm:gap-2 sm:px-4">
        <CalendarDays aria-hidden="true" className="hidden size-4 sm:block" />
        <span>Agendar<span className="hidden sm:inline"> cita</span></span>
        <ChevronDown aria-hidden="true" className="size-4 transition-transform group-data-popup-open:rotate-180 motion-reduce:transition-none" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} collisionPadding={12} className="z-[60]">
          <Menu.Popup className="w-64 max-w-[var(--available-width)] origin-[var(--transform-origin)] rounded-xl border border-white/15 bg-[#0D1627] p-1.5 shadow-xl outline-none transition-[opacity,transform] duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none">
            <Menu.Item className={itemClass} render={<Link href="/agendar-cita" />}>
              <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-sky-300" />
              Reservar en línea
            </Menu.Item>
            <Menu.Item className={itemClass} render={<a href={whatsappLink()} target="_blank" rel="noopener noreferrer" />}>
              <MessageCircle aria-hidden="true" className="size-4 shrink-0 text-sky-300" />
              Agendar por WhatsApp
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
