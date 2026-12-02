import Image from "next/image";
import Link from "next/link";
import { cn } from "cn";
import { SOURCE_LIST, UPDATED } from "@/data/market";

const TABS = [
  { key: "overview", label: "Overview", href: "/" },
  { key: "how", label: "How it works", href: "/how-it-works" },
  { key: "sources", label: "Data sources", href: "/sources" },
  { key: "workflow", label: "Workflow", href: "/workflow" },
  { key: "companies", label: "Companies", href: "/companies" },
  { key: "radar", label: "This week", href: "/radar" },
] as const;

type Hero = { eyebrow: string; title: string; aside: string; lede: string };

const DEFAULT_HERO: Hero = {
  eyebrow: "Market size · Netherlands",
  title: "How many companies can we sell to?",
  aside: "Three sources, one scale.",
  lede: "The sales slide, Amplemarket's database, and an estimate built from IND, Belastingdienst and CBS data, side by side.",
};

export function Shell({
  active,
  hero = DEFAULT_HERO,
  children,
}: {
  active: (typeof TABS)[number]["key"];
  hero?: Hero;
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[720px] [background:var(--wash)]" />

      <main className="relative mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <Image src="/logo-settly.svg" alt="Settly" width={98} height={30} priority className="h-[30px] w-auto" />
          <span className="eyebrow rounded-full border border-border bg-card/70 px-3 py-1.5 backdrop-blur">Radar · {UPDATED}</span>
        </header>

        <div className="mt-16 max-w-3xl sm:mt-20">
          <p className="eyebrow !text-brand">{hero.eyebrow}</p>
          <h1 className="mt-3 text-[40px] font-semibold leading-[1.06] tracking-[-0.03em] sm:text-[60px]">
            {hero.title} <span className="text-faint">{hero.aside}</span>
          </h1>
          <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{hero.lede}</p>
        </div>

        <nav aria-label="Dashboard views" className="sticky top-3 z-10 mt-10 mb-10 w-fit max-w-full">
          <ul className="flex overflow-x-auto [scrollbar-width:none] rounded-full border border-border bg-card/85 p-1 shadow-[var(--shadow-card)] backdrop-blur">
            {TABS.map((t) => (
              <li key={t.key}>
                <Link
                  href={t.href}
                  scroll={false}
                  aria-current={active === t.key ? "page" : undefined}
                  className={cn(
                    "block whitespace-nowrap rounded-full px-4 py-2 text-[15px] sm:px-5 font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97]",
                    active === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-strong",
                  )}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {children}

        <footer className="mt-24 border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
          <p className="eyebrow">Sources</p>
          <ul className="mt-3 space-y-1">
            {SOURCE_LIST.map((s) => (
              <li key={s.label}>
                {s.url ? (
                  <a href={s.url} className="underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground" target="_blank" rel="noreferrer">
                    {s.label}
                  </a>
                ) : (
                  s.label
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4">Company-level data only. No personal contact data is stored. Full method: research/tam-sam-som.md.</p>
        </footer>
      </main>
    </div>
  );
}
