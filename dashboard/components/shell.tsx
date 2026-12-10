"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Ban, Building2, House, ListChecks, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Overview", icon: House },
  { href: "/list", label: "Monday list", icon: ListChecks },
  { href: "/signals", label: "Signals", icon: Activity },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/signal-types", label: "Signal setup", icon: SlidersHorizontal },
  { href: "/exclusions", label: "Exclusions", icon: Ban },
];

export function Sidebar({ footer }: { footer: React.ReactNode }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <aside className="border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r">
      <div className="flex items-center gap-3 px-4 pt-5 pb-3 lg:px-5 lg:pb-6">
        <Image src="/logo-settly.svg" alt="Settly" width={82} height={25} priority className="h-[22px] w-auto" />
        <span className="flex items-center gap-1.5 font-display text-[14px] font-semibold text-ink-3">
          <Image src="/radar-mark.svg" alt="" width={20} height={20} className="size-5" />
          Radar
        </span>
      </div>
      <nav aria-label="Radar" className="overflow-x-auto px-3 [scrollbar-width:none] lg:px-3">
        <ul className="flex gap-1 lg:flex-col">
          {NAV.map(({ href, label, icon: Icon }, i) => (
            <li key={href} className={cn(i === 4 && "lg:mt-3 lg:border-t lg:border-line lg:pt-3")}>
              <Link
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 whitespace-nowrap rounded-[9px] px-2.5 py-2 text-[13.5px] transition-colors duration-150",
                  active(href) ? "bg-shell-deep font-medium text-ink" : "text-ink-2 hover:bg-white/70",
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={1.7} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="hidden px-5 pb-5 lg:mt-auto lg:block">{footer}</div>
    </aside>
  );
}
